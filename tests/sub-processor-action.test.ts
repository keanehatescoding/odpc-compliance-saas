import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { openTestDb } from "./helpers/db";

// The actions read the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));

const { deleteProcessor, deleteSubProcessor, saveSubProcessor } = await import("@/app/actions/processors");
const { getSubProcessor, listSubProcessors } = await import("@/lib/queries");
const { activityLog, organizations, processors, subProcessors, users } = schema;

let processorId: string;
let otherOrg: string;
let otherProcessor: string;

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ name: "Cloud Host", service: "Runs the servers", ...fields })) f.set(k, v);
  return f;
};
const save = (fields: Record<string, string> = {}, to = processorId) => saveSubProcessor(to, undefined, form(fields));
const saved = (fields: Record<string, string> = {}) => expect(save(fields)).rejects.toThrow(`redirect:/processors/${processorId}`);
const summaries = async () => (await ctx.db.select().from(activityLog).where(eq(activityLog.subjectId, processorId))).map((r) => r.summary);
const only = async () => {
  const rows = await ctx.db.select().from(subProcessors);
  expect(rows).toHaveLength(1);
  return rows[0];
};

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
  const rows = await ctx.db
    .insert(processors)
    .values([
      { orgId: orgs[0].id, name: "Elimu", service: "School system" },
      { orgId: orgs[1].id, name: "Theirs", service: "Payroll" },
    ])
    .returning();
  processorId = rows[0].id;
  otherProcessor = rows[1].id;
});

describe("saveSubProcessor", () => {
  it("adds one, then logs authorising it apart from other edits", async () => {
    await saved();
    const sub = await only();
    expect(sub).toMatchObject({ processorId, authorisedOn: null, sameTerms: false });

    await saved({ id: sub.id, updatedAt: sub.updatedAt.toISOString(), authorisedOn: "2026-03-04", sameTerms: "on" });
    expect(await only()).toMatchObject({ authorisedOn: "2026-03-04", sameTerms: true });
    expect((await summaries()).sort()).toEqual([
      "added “Cloud Host”, a sub-processor of “Elimu”",
      "edited “Cloud Host”, a sub-processor of “Elimu” (whether the same terms apply)",
      "recorded authorising “Cloud Host”, a sub-processor of “Elimu”, on 4 Mar 2026",
    ]);
  });

  it("refuses a form opened before someone else's change", async () => {
    await saved();
    const sub = await only();
    const stale = await save({ id: sub.id, updatedAt: new Date(0).toISOString(), name: "Renamed" });
    expect(stale?.message).toContain("Someone else changed this");
    expect(stale?.values?.name).toBe("Renamed");
    expect((await only()).name).toBe("Cloud Host");
  });

  it("asks before an authorisation passes to different details, and logs the answer", async () => {
    await saved({ authorisedOn: "2026-03-04", sameTerms: "on" });
    const sub = await only();
    const change = { id: sub.id, updatedAt: sub.updatedAt.toISOString(), name: "Other Host", authorisedOn: "2026-03-04", sameTerms: "on" };
    const asked = await save(change);
    expect(asked?.errors?.stillCovered?.[0]).toContain("authorisation and contract terms on record were for the earlier details");
    expect(asked?.values?.name).toBe("Other Host");
    expect((await only()).name).toBe("Cloud Host");

    await saved({ ...change, stillCovered: "on" });
    expect(await only()).toMatchObject({ name: "Other Host", authorisedOn: "2026-03-04" });
    expect(await summaries()).toContain(
      "confirmed that the authorisation and contract terms on record still cover “Other Host”, a sub-processor of “Elimu”, recorded before as “Cloud Host”",
    );
  });

  it("doesn't ask once the authorisation and terms are cleared", async () => {
    await saved({ authorisedOn: "2026-03-04", sameTerms: "on" });
    const sub = await only();
    await saved({ id: sub.id, updatedAt: sub.updatedAt.toISOString(), name: "Other Host" });
    expect(await only()).toMatchObject({ name: "Other Host", authorisedOn: null, sameTerms: false });
  });

  it("keeps to the organisation's own processors", async () => {
    expect((await save({}, otherProcessor))?.message).toBe("Processor not found.");
    const [theirs] = await ctx.db.insert(subProcessors).values({ processorId: otherProcessor, name: "Hidden", service: "Hosting" }).returning();
    expect((await save({ id: theirs.id, updatedAt: theirs.updatedAt.toISOString() }))?.message).toBe("Sub-processor not found.");
    await expect(deleteSubProcessor(otherProcessor, theirs.id)).rejects.toThrow("redirect:");
    await expect(deleteSubProcessor(processorId, theirs.id)).rejects.toThrow("redirect:");
    expect((await only()).name).toBe("Hidden");

    expect(await listSubProcessors(ctx.org.id)).toEqual([]);
    expect(await getSubProcessor(ctx.org.id, otherProcessor, theirs.id)).toBeNull();
    expect(await getSubProcessor(otherOrg, otherProcessor, theirs.id)).toMatchObject({ sub: { name: "Hidden" }, processor: { name: "Theirs" } });
  });
});

describe("deleteSubProcessor", () => {
  it("deletes it and says so in the processor's history", async () => {
    await saved();
    await expect(deleteSubProcessor(processorId, (await only()).id)).rejects.toThrow(`redirect:/processors/${processorId}`);
    expect(await ctx.db.select().from(subProcessors)).toEqual([]);
    expect(await summaries()).toContain("deleted “Cloud Host”, a sub-processor of “Elimu”");
  });
});

describe("deleteProcessor", () => {
  it("names the sub-processors that go with it", async () => {
    await saved();
    await expect(deleteProcessor(processorId, [(await only()).id])).rejects.toThrow(/^redirect:\/processors$/);
    expect(await ctx.db.select().from(subProcessors)).toEqual([]);
    expect((await summaries()).slice(-2).sort()).toEqual(["deleted the processor “Elimu”", "deleted “Cloud Host”, a sub-processor of “Elimu”"]);
  });

  it("deletes nothing when a sub-processor was added after the page was opened", async () => {
    await saved();
    await expect(deleteProcessor(processorId, [])).rejects.toThrow(`redirect:/processors/${processorId}?kept=1`);
    expect((await only()).name).toBe("Cloud Host");
    expect(await summaries()).toHaveLength(1);
  });

  it("leaves another organisation's alone", async () => {
    await ctx.db.insert(subProcessors).values({ processorId: otherProcessor, name: "Hidden", service: "Hosting" });
    await expect(deleteProcessor(otherProcessor, [(await only()).id])).rejects.toThrow("redirect:/processors");
    expect((await only()).name).toBe("Hidden");
    expect(await ctx.db.select().from(processors)).toHaveLength(2);
  });
});
