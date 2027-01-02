import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { subjectLinks } from "@/lib/activity";
import { openTestDb } from "./helpers/db";

// The actions read the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));

const { deleteInternalComplaint, saveInternalComplaint } = await import("@/app/actions/internal-complaints");
const { getInternalComplaint, listInternalComplaints } = await import("@/lib/queries");
const { activityLog, organizations, processingActivities, internalComplaints, users } = schema;

let otherOrg: string;
let activityId: string;
let otherActivity: string;

const save = (fields: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ activityId, receivedOn: "2026-10-01", kind: "disclosure", summary: "List on the board", complainant: "Achieng Otieno", ...fields })) f.set(k, v);
  return saveInternalComplaint(undefined, f);
};
const only = async () => {
  const rows = await ctx.db.select().from(internalComplaints);
  expect(rows).toHaveLength(1);
  return rows[0];
};
const log = () => ctx.db.select().from(activityLog);

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [user] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "Wanjiku", passwordHash: "x" }).returning();
  const orgs = await ctx.db
    .insert(organizations)
    .values(["Sunrise", "Other"].map((name) => ({ name, sector: "education", size: "micro_small" as const })))
    .returning();
  ctx.user.id = user.id;
  ctx.org.id = orgs[0].id;
  otherOrg = orgs[1].id;
  const activities = await ctx.db
    .insert(processingActivities)
    .values(orgs.map((o) => ({ orgId: o.id, name: "Student records", purpose: "Teaching", lawfulBasis: "contract", retentionPeriod: "7 years" })))
    .returning();
  activityId = activities.find((a) => a.orgId === ctx.org.id)!.id;
  otherActivity = activities.find((a) => a.orgId === otherOrg)!.id;
});

describe("saveInternalComplaint", () => {
  it("logs a complaint and its edits without saying who complained", async () => {
    await expect(save()).rejects.toThrow("redirect:/internal-complaints/");
    const row = await only();
    expect(row).toMatchObject({ orgId: ctx.org.id, activityId, kind: "disclosure", complainant: "Achieng Otieno", repliedOn: null });

    await expect(save({ id: row.id, updatedAt: row.updatedAt.toISOString(), activityId: "", actionTaken: "Took it down", repliedOn: "2026-10-03" })).rejects.toThrow(`redirect:/internal-complaints/${row.id}`);
    expect(await only()).toMatchObject({ activityId: null, actionTaken: "Took it down", repliedOn: "2026-10-03" });
    const entries = await log();
    expect(entries.map((e) => e.summary).sort()).toEqual([
      "edited the internal complaint received 1 Oct 2026 (processing activity, what was done, replied on)",
      "logged the internal complaint received 1 Oct 2026",
    ]);
    expect((await subjectLinks(ctx.db, ctx.org.id, entries)).get(entries[0].id)).toBe(`/internal-complaints/${row.id}`);
  });

  it("refuses a save from a page opened before someone else's change", async () => {
    await expect(save()).rejects.toThrow("redirect:");
    const opened = await only();
    const edit = { id: opened.id, updatedAt: opened.updatedAt.toISOString() };
    // Saving it unchanged isn't a change.
    await expect(save(edit)).rejects.toThrow("redirect:");
    await expect(save({ ...edit, actionTaken: "Took it down" })).rejects.toThrow("redirect:");

    const refused = await save({ ...edit, actionTaken: "Called them" });
    expect(refused).toMatchObject({ message: expect.stringContaining("Someone else changed this"), values: { actionTaken: "Called them" } });
    expect(await save({ id: opened.id, actionTaken: "Called them" })).toMatchObject({ message: expect.stringContaining("Someone else changed this") });
    expect(await only()).toMatchObject({ actionTaken: "Took it down" });
    expect(await log()).toHaveLength(2);
  });

  it("logs nothing for an organisation that has just been deleted", async () => {
    await ctx.db.update(organizations).set({ deletedAt: new Date() }).where(eq(organizations.id, ctx.org.id));
    expect(await save()).toEqual({ message: "This organisation has been deleted." });
    expect(await ctx.db.select().from(internalComplaints)).toEqual([]);
    expect(await log()).toEqual([]);
  });

  it("refuses another organisation's activity or complaint", async () => {
    expect(await save({ activityId: otherActivity })).toMatchObject({ errors: { activityId: expect.any(Array) } });
    const [theirs] = await ctx.db.insert(internalComplaints).values({ orgId: otherOrg, kind: "other", receivedOn: "2026-10-01", summary: "Theirs" }).returning();
    expect(await save({ id: theirs.id })).toEqual({ message: "Complaint not found." });
    expect(await save({ id: "nonsense" })).toEqual({ message: "Complaint not found." });
    expect(await only()).toMatchObject({ summary: "Theirs" });
    expect(await getInternalComplaint(ctx.org.id, theirs.id)).toBeNull();
    expect(await listInternalComplaints(ctx.org.id)).toEqual([]);
  });
});

it("deletes and logs the organisation's own complaint, and no one else's", async () => {
  const rows = await ctx.db
    .insert(internalComplaints)
    .values([ctx.org.id, otherOrg].map((orgId) => ({ orgId, kind: "other", receivedOn: "2026-10-01", summary: "x" })))
    .returning();
  for (const r of rows) await expect(deleteInternalComplaint(r.id)).rejects.toThrow("redirect:/internal-complaints");
  expect(await only()).toMatchObject({ orgId: otherOrg });
  expect((await log()).map((e) => e.summary)).toEqual(["deleted the internal complaint received 1 Oct 2026"]);
});

it("keeps the complaint, unlinked, when its activity is deleted", async () => {
  await expect(save()).rejects.toThrow("redirect:");
  await ctx.db.delete(processingActivities).where(eq(processingActivities.id, activityId));
  expect(await only()).toMatchObject({ activityId: null });
});
