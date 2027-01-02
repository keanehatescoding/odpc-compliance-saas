import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { NOTHING_DUE } from "@/lib/disposal";
import { openTestDb } from "./helpers/db";

// The action reads the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));

const { saveDisposal } = await import("@/app/actions/disposals");
const { activityLog, disposals, organizations, users } = schema;

const save = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ description: "Old staff files", disposedOn: "2026-10-01", ...fields })) f.set(k, v);
  return saveDisposal(undefined, f);
};
const disposal = { found: "some", method: "shredded", reason: "erasure", recordCount: "240" };
const only = async () => {
  const rows = await ctx.db.select().from(disposals);
  expect(rows).toHaveLength(1);
  return rows[0];
};

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [user] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "Wanjiku", passwordHash: "x" }).returning();
  const [org] = await ctx.db.insert(organizations).values({ name: "Sunrise", sector: "education", size: "micro_small" as const }).returning();
  ctx.user.id = user.id;
  ctx.org.id = org.id;
});

describe("saveDisposal", () => {
  it("won't turn the record of a disposal into a check", async () => {
    await expect(save(disposal)).rejects.toThrow("redirect:/disposals/");
    const before = await only();

    expect(await save({ ...disposal, id: before.id, found: NOTHING_DUE })).toMatchObject({ message: expect.stringContaining("can't become a check") });
    expect(await only()).toEqual(before);
    expect(await ctx.db.select().from(activityLog)).toHaveLength(1);
  });

  it("edits a disposal when the form doesn't ask what happened", async () => {
    await expect(save(disposal)).rejects.toThrow("redirect:/disposals/");
    const { id } = await only();
    await expect(save({ id, method: "shredded", reason: "erasure", recordCount: "250" })).rejects.toThrow(`redirect:/disposals/${id}`);
    expect(await only()).toMatchObject({ recordCount: 250, method: "shredded" });
  });

  it("lets a check logged by mistake become a disposal", async () => {
    await expect(save({ found: NOTHING_DUE })).rejects.toThrow("redirect:/disposals/");
    const { id } = await only();
    await expect(save({ ...disposal, id })).rejects.toThrow(`redirect:/disposals/${id}`);
    expect(await only()).toMatchObject({ method: "shredded", reason: "erasure", recordCount: 240 });
  });
});
