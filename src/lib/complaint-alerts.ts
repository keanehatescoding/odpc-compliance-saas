import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { complaintAlertLog, complaints, organizations, type Complaint } from "@/db/schema";
import { abandoned, deliverClaimed, ownClaim, sentOrClaimed } from "./alert-delivery";
import { complaintStatus, daysToAct, dueComplaintAlert, formatDaysLeft, kindInfo, type ComplaintAlertKind } from "./complaint";
import { formatDate, todayInKenya } from "./dates";
import type { SendEmail } from "./email";
import { reminderRecipients } from "./reminders";

export interface ComplaintAlertRunResult {
  checked: number;
  sent: { complaintId: string; kind: ComplaintAlertKind; to: string[] }[];
  failed: { complaintId: string; error: string }[];
}

/**
 * Emails the team about ODPC complaints and notices close to or past the date
 * to respond. Claimed in complaint_alert_log before sending, as with data
 * subject request alerts, so it is safe to run often.
 */
export async function runComplaintAlerts(
  db: Db,
  sendEmail: SendEmail,
  opts: { now?: Date; appUrl?: string; complaintId?: string } = {},
): Promise<ComplaintAlertRunResult> {
  const now = opts.now ?? new Date();
  // Claims are checked, made and marked sent at the time they happen: a run may reach an alert long after it began.
  const clock = () => opts.now ?? new Date();
  const today = todayInKenya(now);
  const appUrl = opts.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const result: ComplaintAlertRunResult = { checked: 0, sent: [], failed: [] };

  const awaiting = and(isNull(complaints.respondedOn), isNull(complaints.closedOn));
  const rows = await db
    .select({ complaint: complaints, org: organizations })
    .from(complaints)
    .innerJoin(organizations, eq(organizations.id, complaints.orgId))
    .where(and(awaiting, opts.complaintId ? eq(complaints.id, opts.complaintId) : undefined));

  for (const { complaint: listed, org } of rows) {
    result.checked++;
    try {
      if (!dueComplaintAlert(listed, today, await sentKinds(db, listed.id, clock()))) continue;

      const to = await reminderRecipients(db, org);
      if (to.length === 0) continue;

      // The row above may predate an edit that moved the deadline, and an edit
      // clears the claims made for the old one. Lock the complaint (as edits do),
      // reload it and decide again, so a stale deadline can't claim an alert.
      // The wait for that lock is bounded like the others below; on timeout
      // nothing is claimed and the catch reports it.
      const claim = await boundedWait(db, async (tx) => {
        const [complaint] = await tx
          .select()
          .from(complaints)
          .where(and(eq(complaints.id, listed.id), awaiting))
          .for("update");
        if (!complaint) return null;
        const kind = dueComplaintAlert(complaint, today, await sentKinds(tx, complaint.id, clock()));
        if (!kind) return null;
        const claimedAt = clock();
        const [claimed] = await tx
          .insert(complaintAlertLog)
          .values({ complaintId: complaint.id, kind, recipients: to, claimedAt, sentAt: null })
          // A claim left by a run that died before sending is taken over.
          .onConflictDoUpdate({
            target: [complaintAlertLog.complaintId, complaintAlertLog.kind],
            set: { recipients: to, claimedAt },
            setWhere: abandoned(complaintAlertLog, claimedAt),
          })
          .returning({ id: complaintAlertLog.id });
        return claimed ? { id: claimed.id, complaint, kind, claimedAt } : null;
      });
      if (!claim) continue;
      const { complaint, kind } = claim;

      const mine = ownClaim(complaintAlertLog, eq(complaintAlertLog.id, claim.id), claim.claimedAt);
      const email = (c: Complaint, orgName: string, recipients: string[]) => ({
        to: recipients,
        subject: alertSubject(orgName, c, today),
        text: alertBody(orgName, c, today, `${appUrl}/complaints/${c.id}`),
      });
      const delivery = await deliverClaimed(sendEmail, email(complaint, org.name, to), {
        label: "complaint alert",
        // An edit since the claim may have moved the deadline (deleting the
        // claim) or recorded a response, so the alert no longer applies; or it
        // may have changed what the email says or who it goes to, so build it
        // from the complaint and organization as they are now. The complaint is
        // locked, as edits lock it, until the claim is released: an edit that
        // reopens the complaint either lands first and is seen here, or waits
        // for the release and its own run claims the alert afresh. The row is
        // locked by ID alone, not filtered to awaiting complaints: a responded or
        // closed row must be locked too, or an edit reopening it could commit and
        // run (skipping the held claim) between this read and the release below.
        // complaintStatus then rules out a responded or closed complaint.
        // On a lock timeout this throws, the claim is released, and the next run retries.
        current: () =>
          boundedWait(db, async (tx) => {
            const [locked] = await tx.select().from(complaints).where(eq(complaints.id, complaint.id)).for("update");
            // The organization is read in its own statement, after the lock is
            // held. A join that waited for the lock would see the complaint as
            // the edit left it but the organization as it was before the wait,
            // missing a reminder address replaced meanwhile.
            const [org] = locked ? await tx.select().from(organizations).where(eq(organizations.id, locked.orgId)) : [];
            const [held] = await tx.select({ id: complaintAlertLog.id }).from(complaintAlertLog).where(mine);
            const recipients =
              locked && org && held && complaintStatus(locked, today) === kind ? await reminderRecipients(tx, org) : [];
            if (!locked || !org || recipients.length === 0) {
              await tx.delete(complaintAlertLog).where(mine);
              return null;
            }
            return email(locked, org.name, recipients);
          }),
        // An edit that moves the deadline deletes this claim row, holding it until
        // the edit commits, so marking or releasing it can wait on that edit too.
        // A timed-out mark or release leaves the claim to expire with its lease,
        // and a run after that takes it over.
        markSent: (recipients) =>
          boundedWait(db, (tx) =>
            tx.update(complaintAlertLog).set({ sentAt: clock(), recipients }).where(mine).returning({ id: complaintAlertLog.id }),
          ),
        release: () => boundedWait(db, (tx) => tx.delete(complaintAlertLog).where(mine)),
      });
      if (delivery.sent) result.sent.push({ complaintId: complaint.id, kind, to: delivery.sent });
      if (delivery.error) result.failed.push({ complaintId: complaint.id, error: delivery.error });
    } catch (err) {
      // One complaint's failure -- say, its lock timed out behind an edit left
      // open -- is reported, not allowed to end the run: the complaints after
      // it are still checked, and the cron jobs after this run still run. A
      // failure before the claim leaves none; one after it is released or
      // expires with its lease. Either way the next run retries.
      result.failed.push({ complaintId: listed.id, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return result;
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Runs `fn` in a transaction that gives up on any lock it waits more than 5s
 * for. Edits hold the complaint and its claims only briefly; one left open
 * mustn't stall the scheduled run, and the jobs after it, behind a single
 * complaint's alert.
 */
function boundedWait<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local lock_timeout = '5s'`);
    return fn(tx);
  });
}

async function sentKinds(db: Db, complaintId: string, now: Date): Promise<Set<string>> {
  const rows = await db
    .select({ kind: complaintAlertLog.kind })
    .from(complaintAlertLog)
    .where(and(eq(complaintAlertLog.complaintId, complaintId), sentOrClaimed(complaintAlertLog, now)));
  return new Set(rows.map((r) => r.kind));
}

function alertSubject(orgName: string, c: Complaint, today: string): string {
  const info = kindInfo(c.kind);
  const left = daysToAct(c, today);
  if (left < 0) return `${orgName}: the ODPC ${info.short} is overdue`;
  return `${orgName}: ${info.todo.toLowerCase()} the ODPC ${info.short} (${formatDaysLeft(left)})`;
}

// The complainant isn't named: the email goes to every owner, and the page it links to says who it is.
function alertBody(orgName: string, c: Complaint, today: string, link: string): string {
  const info = kindInfo(c.kind);
  const due = formatDate(c.dueOn);
  const left = daysToAct(c, today);
  const what = `${/^[aeiou]/.test(info.short) ? "an" : "a"} ${info.short}`;
  return [
    `Hello,`,
    ``,
    `${orgName} received ${what} from the Office of the Data Protection Commissioner on ${formatDate(c.receivedOn)}${c.reference ? ` (reference ${c.reference})` : ""}.`,
    ``,
    left >= 0
      ? `The date to act on it is ${due} (${formatDaysLeft(left)}), under ${info.provision}.`
      : `The date to act on it, ${due}, has passed. Deal with it as soon as you can, and tell the ODPC why it is late.`,
    ``,
    info.guidance,
    ``,
    `Record what you did here:`,
    link,
  ].join("\n");
}
