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

const { deleteSharing, saveSharing } = await import("@/app/actions/sharing");
const { activitySharing, getSharing, listSharing } = await import("@/lib/queries");
const { activityLog, organizations, processingActivities, sharingRecords, users } = schema;

let otherOrg: string;
let activityId: string;
let otherActivity: string;

const save = (fields: Record<string, string> = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ activityId, recipient: "County office", direction: "give", frequency: "routine", ...fields })) f.set(k, v);
  return saveSharing(undefined, f);
};
const only = async () => {
  const rows = await ctx.db.select().from(sharingRecords);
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

describe("saveSharing", () => {
  it("adds a record, then logs which fields an edit changed", async () => {
    await expect(save()).rejects.toThrow("redirect:/sharing/");
    const row = await only();
    expect(row).toMatchObject({ orgId: ctx.org.id, activityId, recipient: "County office", outsideKenya: false, agreementSignedOn: null });

    await expect(save({ id: row.id, agreementSignedOn: "2026-03-04", purpose: "Ranking" })).rejects.toThrow(`redirect:/sharing/${row.id}`);
    expect(await only()).toMatchObject({ agreementSignedOn: "2026-03-04", purpose: "Ranking" });
    const entries = await log();
    expect(entries.map((e) => e.summary).sort()).toEqual([
      "added the data sharing with County office",
      "edited the data sharing with County office (purpose, agreement date)",
    ]);
    expect((await subjectLinks(ctx.db, ctx.org.id, entries)).get(entries[0].id)).toBe(`/sharing/${row.id}`);
  });

  it("refuses another organisation's activity or record", async () => {
    expect(await save({ activityId: otherActivity })).toMatchObject({ errors: { activityId: expect.any(Array) } });
    const [theirs] = await ctx.db.insert(sharingRecords).values({ orgId: otherOrg, activityId: otherActivity, recipient: "Theirs" }).returning();
    expect(await save({ id: theirs.id })).toEqual({ message: "Sharing record not found." });
    expect(await save({ id: "nonsense" })).toEqual({ message: "Sharing record not found." });
    expect(await only()).toMatchObject({ recipient: "Theirs" });
    expect(await getSharing(ctx.org.id, theirs.id)).toBeNull();
    expect(await listSharing(ctx.org.id)).toEqual([]);
    expect(await activitySharing(ctx.org.id, otherActivity)).toEqual([]);
  });
});

describe("deleteSharing", () => {
  it("deletes and logs the organisation's own record, and no one else's", async () => {
    const rows = await ctx.db
      .insert(sharingRecords)
      .values([{ orgId: ctx.org.id, recipient: "Ours" }, { orgId: otherOrg, recipient: "Theirs" }])
      .returning();
    for (const r of rows) await expect(deleteSharing(r.id)).rejects.toThrow("redirect:/sharing");
    expect(await only()).toMatchObject({ recipient: "Theirs" });
    expect((await log()).map((e) => e.summary)).toEqual(["deleted the data sharing with Ours"]);
  });
});

it("keeps the record, unlinked, when its activity is deleted", async () => {
  await ctx.db.insert(sharingRecords).values({ orgId: ctx.org.id, activityId, recipient: "County office" });
  await ctx.db.delete(processingActivities).where(eq(processingActivities.id, activityId));
  expect(await only()).toMatchObject({ activityId: null });
});
