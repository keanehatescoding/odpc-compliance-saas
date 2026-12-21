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

function form(changes: Record<string, string> = {}): FormData {
  const f = new FormData();
  const fields = { ...base, id: "", ...changes };
  for (const [k, v] of Object.entries(fields)) if (v) f.set(k, v);
  return f;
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
  it("logs a post-save alert failure without its recipients or mail server text", async () => {
    const c = await storeComplaint();
    vi.mocked(runComplaintAlerts).mockResolvedValueOnce({ checked: 1, sent: [], failed: [{ complaintId: c.id, error: "The mail server rejected dpo@sunrise.ke; the others were sent the email." }] });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(after).mockClear();

    await saveComplaint(undefined, form({ id: c.id, summary: "Shared an address." }));
    await (vi.mocked(after).mock.calls[0][0] as () => Promise<void>)();

    expect(logged).toHaveBeenCalledWith(`Complaint alert for ${c.id} failed`);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("dpo@sunrise.ke");
    logged.mockRestore();
  });
});
