import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { openTestDb } from "./helpers/db";

// The action reads the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireOrgContext: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock("next/server", () => ({ after: vi.fn() }));

const { addBreachUpdate, chooseNoticeEntries, saveBreach } = await import("@/app/actions/breaches");
const { breaches, breachUpdates, memberships, organizations, users } = schema;

/** Submits the form; an edit is made on the latest version unless `updatedAt` says otherwise. */
const save = async (fields: Record<string, string>, listedData: string[] = []) => {
  const f = new FormData();
  if (fields.id) f.set("updatedAt", (await current(fields.id)).updatedAt.toISOString());
  const base = {
    title: "Fee list leak",
    kind: "misdirected",
    role: "controller",
    description: "Sent to the wrong WhatsApp group.",
    discoveredAt: "2026-09-27T09:00",
    risk: "unassessed",
  };
  for (const [k, v] of Object.entries({ ...base, ...fields })) f.set(k, v);
  for (const k of listedData) f.append("listedData", k);
  return saveBreach(undefined, f);
};

const current = async (id: string) => (await ctx.db.select().from(breaches).where(eq(breaches.id, id)))[0];

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [u] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "owner", passwordHash: "scrypt$x" }).returning({ id: users.id });
  const [o] = await ctx.db.insert(organizations).values({ name: "Sunrise", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
  await ctx.db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
  ctx.user.id = u.id;
  ctx.org = { id: o.id };
});

it("refuses to rule out harm for listed data until it's confirmed, then logs that", async () => {
  await expect(save({}, ["debts_credit"])).rejects.toThrow("redirect:/breaches/");
  const [b] = await ctx.db.select().from(breaches);
  expect(b).toMatchObject({ listedData: ["debts_credit"], listedDataNone: false, unlikelyConfirmed: false, noSubjectNoticeGround: null });

  const unlikely = { id: b.id, risk: "unlikely", riskNotes: "Deleted unread.", discoveryNotes: "A parent phoned." };
  expect((await save(unlikely, ["debts_credit"]))?.errors?.risk?.[0]).toMatch(/reg\. 37/);
  expect((await ctx.db.select().from(breaches))[0].risk).toBe("unassessed");

  const confirmed = { ...unlikely, unlikelyConfirmed: "debts_credit" };
  await expect(save(confirmed, ["debts_credit"])).rejects.toThrow("redirect:/breaches/");
  // Saving again adds nothing to the log.
  await expect(save(confirmed, ["debts_credit"])).rejects.toThrow("redirect:/breaches/");
  expect((await ctx.db.select().from(breaches))[0]).toMatchObject({ risk: "unlikely", unlikelyConfirmed: true, discoveryNotes: "A parent phoned." });
  const confirmations = async () =>
    (await ctx.db.select().from(breachUpdates).where(eq(breachUpdates.breachId, b.id)))
      .map((u) => u.note)
      .filter((n) => n.startsWith("Harm confirmed as unlikely"));
  expect(await confirmations()).toEqual([expect.stringMatching(/Debts and balances.*Reasons: Deleted unread\.$/)]);

  // More data needs a new confirmation, and new reasons are logged too.
  expect((await save(confirmed, ["debts_credit", "login"]))?.errors?.risk?.[0]).toMatch(/reg\. 37/);
  await expect(save({ ...confirmed, unlikelyConfirmed: "debts_credit,login" }, ["debts_credit", "login"])).rejects.toThrow("redirect:");
  await expect(
    save({ ...confirmed, unlikelyConfirmed: "debts_credit,login", riskNotes: "Nobody opened it." }, ["debts_credit", "login"]),
  ).rejects.toThrow("redirect:");
  expect(await confirmations()).toHaveLength(3);
});

it("doesn't let notifying the controller stand for notifying the ODPC", async () => {
  const notified = { risk: "real_risk", notifiedAt: "2026-09-27T12:00" };
  await expect(save({ ...notified, role: "processor" })).rejects.toThrow("redirect:/breaches/");
  const [b] = await ctx.db.select().from(breaches);

  const refused = await save({ ...notified, id: b.id });
  expect(refused?.errors?.notifiedAt?.[0]).toMatch(/recorded as notifying the data controller.*notified the ODPC/);
  expect(refused?.values).toMatchObject({ role: "controller" });
  expect((await ctx.db.select().from(breaches))[0].role).toBe("processor");

  // A new date, no date, or saying the date is right will do.
  await expect(save({ ...notified, id: b.id, recipientConfirmed: "on" })).rejects.toThrow("redirect:");
  const log = (await ctx.db.select().from(breachUpdates).where(eq(breachUpdates.breachId, b.id))).map((u) => u.note);
  expect(log.filter((n) => n.startsWith("Notified "))).toEqual([
    expect.stringMatching(/^Notified the data controller on/),
    expect.stringMatching(/^Notified the ODPC on/),
  ]);
  await expect(save({ ...notified, id: b.id, role: "processor", notifiedAt: "2026-09-27T13:00" })).rejects.toThrow("redirect:");
  await expect(save({ ...notified, id: b.id, notifiedAt: "" })).rejects.toThrow("redirect:");
  expect((await ctx.db.select().from(breaches))[0]).toMatchObject({ role: "controller", notifiedAt: null });
});

it("won't save over a colleague's changes until the person has seen them", async () => {
  await expect(save({})).rejects.toThrow("redirect:");
  const [b] = await ctx.db.select().from(breaches);
  const opened = b.updatedAt.toISOString();
  const [jane] = await ctx.db.insert(users).values({ email: "jane@sunrise.ke", name: "Jane", passwordHash: "scrypt$x" }).returning({ id: users.id });

  const owner = ctx.user.id;
  ctx.user.id = jane.id;
  await expect(save({ id: b.id, measures: "Message deleted." })).rejects.toThrow("redirect:");
  ctx.user.id = owner;

  const mine = { id: b.id, updatedAt: opened, lessons: "Check the group first." };
  const refused = await save(mine);
  expect(refused?.changed?.edits).toEqual([expect.stringMatching(/: Jane edited .*Fee list leak.* \(measures\)$/)]);
  expect(refused?.values).toMatchObject({ lessons: "Check the group first." });
  expect(await current(b.id)).toMatchObject({ measures: "Message deleted.", lessons: "" });

  // Saving again without changing anything isn't a change to warn about.
  const latest = (await current(b.id)).updatedAt;
  await expect(save({ id: b.id, measures: "Message deleted." })).rejects.toThrow("redirect:");
  expect((await current(b.id)).updatedAt).toEqual(latest);

  // A form with no version, such as one opened before this check existed, is refused too.
  expect((await save({ ...mine, updatedAt: "" }))?.changed?.edits).toEqual([]);

  // Agreeing covers only the changes that were listed.
  const agreed = { ...mine, overwrite: refused!.changed!.version };
  await expect(save({ id: b.id, measures: "Message deleted by all." })).rejects.toThrow("redirect:");
  const again = await save(agreed);
  expect(again?.changed?.edits).toHaveLength(2);
  expect((await current(b.id)).lessons).toBe("");
  await expect(save({ ...agreed, overwrite: again!.changed!.version })).rejects.toThrow("redirect:");
  expect(await current(b.id)).toMatchObject({ measures: "", lessons: "Check the group first." });
});

it("puts only the chosen log entries in the draft notification", async () => {
  const form = (fields: Record<string, string | string[]>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ role: "controller", ...fields })) for (const x of [v].flat()) f.append(k, x);
    return f;
  };
  await expect(save({})).rejects.toThrow("redirect:");
  const [b] = await ctx.db.select().from(breaches);
  await addBreachUpdate(undefined, form({ breachId: b.id, note: "Private." }));
  await addBreachUpdate(undefined, form({ breachId: b.id, note: "Asked the admin to delete it.", inNotice: "on" }));
  const log = () => ctx.db.select().from(breachUpdates);
  const chosen = async () => (await log()).filter((u) => u.inNotice).map((u) => u.note);
  expect(await chosen()).toEqual(["Asked the admin to delete it."]);

  const id = Object.fromEntries((await log()).map((u) => [u.note, u.id]));
  const logged = Object.keys(id).find((n) => n.startsWith("Breach logged"))!;
  // An entry that wasn't on the page keeps its setting, even if its id is sent.
  await chooseNoticeEntries(undefined, form({ breachId: b.id, shown: [id[logged]], inNotice: [id[logged], id["Private."]] }));
  expect((await chosen()).sort()).toEqual(["Asked the admin to delete it.", logged]);
  const asked = id["Asked the admin to delete it."];
  // Two pages opened with the same entries ticked: the later save keeps what the first one changed.
  const page = { breachId: b.id, shown: Object.values(id), wasIn: [asked, id[logged]] };
  await chooseNoticeEntries(undefined, form({ ...page, inNotice: [id[logged]] }));
  await chooseNoticeEntries(undefined, form({ ...page, inNotice: [asked, id[logged], id["Private."]] }));
  expect((await chosen()).sort()).toEqual([logged, "Private."]);
  await chooseNoticeEntries(undefined, form({ ...page, wasIn: Object.values(id) }));
  expect(await chosen()).toEqual([]);

  // Entries chosen for the ODPC aren't passed on when the draft becomes one for the controller.
  await chooseNoticeEntries(undefined, form({ ...page, wasIn: [], inNotice: [asked] }));
  await expect(save({ id: b.id })).rejects.toThrow("redirect:");
  expect(await chosen()).toEqual(["Asked the admin to delete it."]);
  await expect(save({ id: b.id, role: "processor" })).rejects.toThrow("redirect:");
  expect(await chosen()).toEqual([]);

  // Nor are they when chosen on a page opened before that.
  expect((await chooseNoticeEntries(undefined, form({ ...page, wasIn: [], inNotice: [asked] })))?.message).toMatch(/now goes to the data controller/);
  expect((await addBreachUpdate(undefined, form({ breachId: b.id, note: "Late.", inNotice: "on" })))?.message).toMatch(/left out of the draft/);
  expect(await chosen()).toEqual([]);
  expect((await log()).map((u) => u.note)).toContain("Late.");

  // Another organisation can't change it.
  const mine = ctx.org;
  const [other] = await ctx.db.insert(organizations).values({ name: "Other", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
  ctx.org = { id: other.id };
  const res = await chooseNoticeEntries(undefined, form({ breachId: b.id, shown: id[logged], inNotice: id[logged] }));
  ctx.org = mine;
  expect(res?.message).toBe("Breach not found.");
  expect(await chosen()).toEqual([]);
});
