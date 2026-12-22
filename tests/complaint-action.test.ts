import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { openTestDb } from "./helpers/db";

const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/complaint-alerts", () => ({ runComplaintAlerts: vi.fn(async () => ({ checked: 0, sent: [], failed: [] })) }));

const { saveComplaint } = await import("@/app/actions/complaints");
const { after } = await import("next/server");
const { runComplaintAlerts } = await import("@/lib/complaint-alerts");
const { complaints, memberships, organizations, users } = schema;

const base = {
  kind: "complaint",
  reference: "ODPC/CONF/1/5 (77)",
  receivedOn: "2026-10-01",
  dueOn: "2026-10-22",
  complainant: "",
  summary: "Shared a phone number.",
  handledBy: "",
  respondedOn: "",
  response: "",
  closedOn: "",
  outcome: "",
};

function form(updatedAt: string, changes: Record<string, string> = {}): FormData {
  const f = new FormData();
  const fields = { ...base, id: "", updatedAt, dueOnEdited: "", ...changes };
  for (const [k, v] of Object.entries(fields)) if (v) f.set(k, v);
  return f;
}

async function stored(id: string) {
  const [row] = await ctx.db.select().from(complaints).where(eq(complaints.id, id));
  return row;
}

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [u] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "owner", passwordHash: "x" }).returning({ id: users.id });
  const [o] = await ctx.db.insert(organizations).values({ name: "Sunrise Academy", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
  await ctx.db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
  ctx.user = { id: u.id };
  ctx.org = { id: o.id };
});

async function storeComplaint(over: Partial<typeof complaints.$inferInsert> = {}) {
  const [c] = await ctx.db
    .insert(complaints)
    .values({ ...base, respondedOn: null, closedOn: null, orgId: ctx.org.id, loggedBy: ctx.user.id, ...over })
    .returning();
  return c;
}

describe("saveComplaint", () => {
  it("moves an unchanged default deadline when the received date is corrected", async () => {
    const c = await storeComplaint();
    await saveComplaint(
      undefined,
      form(c.updatedAt.toISOString(), { id: c.id, receivedOn: "2026-10-25", dueOn: c.dueOn }),
    );
    expect(await stored(c.id)).toMatchObject({ receivedOn: "2026-10-25", dueOn: "2026-11-15" });
  });

  it("keeps an explicitly re-entered deadline", async () => {
    const c = await storeComplaint();
    await saveComplaint(
      undefined,
      form(c.updatedAt.toISOString(), { id: c.id, receivedOn: "2026-09-25", dueOn: c.dueOn, dueOnEdited: "1" }),
    );
    expect(await stored(c.id)).toMatchObject({ receivedOn: "2026-09-25", dueOn: "2026-10-22" });
  });

  it("rejects a stale form instead of erasing a response someone else recorded", async () => {
    const c = await storeComplaint();
    const openedAt = c.updatedAt.toISOString();
    const later = new Date(c.updatedAt.getTime() + 60_000);
    await ctx.db
      .update(complaints)
      .set({ respondedOn: "2026-10-03", response: "Sent our account by email.", updatedAt: later })
      .where(eq(complaints.id, c.id));

    // A form opened before the response was recorded, correcting the received date.
    const r = await saveComplaint(
      undefined,
      form(openedAt, { id: c.id, receivedOn: "2026-10-25", dueOn: c.dueOn }),
    );
    expect(r).toMatchObject({ message: expect.stringMatching(/Someone else changed this/) });
    expect(await stored(c.id)).toMatchObject({
      receivedOn: "2026-10-01",
      dueOn: "2026-10-22",
      respondedOn: "2026-10-03",
      response: "Sent our account by email.",
    });
  });

  it("returns field errors for an invalid deadline without saving", async () => {
    const c = await storeComplaint();
    const r = await saveComplaint(
      undefined,
      form(c.updatedAt.toISOString(), { id: c.id, receivedOn: "2026-10-25", dueOn: "2026-10-24", dueOnEdited: "1" }),
    );
    expect(r).toMatchObject({ errors: { dueOn: expect.any(Array) } });
    expect(await stored(c.id)).toMatchObject({ receivedOn: "2026-10-01", dueOn: "2026-10-22" });
  });

  it("logs a post-save alert failure without its recipients or mail server text", async () => {
    const c = await storeComplaint();
    vi.mocked(runComplaintAlerts).mockResolvedValueOnce({ checked: 1, sent: [], failed: [{ complaintId: c.id, error: "The mail server rejected dpo@sunrise.ke; the others were sent the email." }] });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(after).mockClear();

    await saveComplaint(undefined, form(c.updatedAt.toISOString(), { id: c.id, summary: "Shared an address." }));
    await (vi.mocked(after).mock.calls[0][0] as () => Promise<void>)();

    expect(logged).toHaveBeenCalledWith(`Complaint alert for ${c.id} failed`);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("dpo@sunrise.ke");
    logged.mockRestore();
  });
});
