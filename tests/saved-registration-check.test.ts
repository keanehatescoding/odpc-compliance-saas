import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { todayInKenya } from "@/lib/dates";
import { applyForDrafts, nothingFiled, registrationTodo, savedCheck } from "@/lib/saved-registration-check";
import { openTestDb } from "./helpers/db";

const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "" }, org: { id: "" }, role: "owner" as "owner" | "admin" | "member" }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: ctx.role }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));

const { saveRegistrationCheck } = await import("@/app/actions/registrations");
const { activityLog, memberships, organizations, users } = schema;

const answers = { staff: "under_10", turnover: "under_5m", role: "controller", purposes: [] as string[] };
const org = (over = {}) => ({ kind: "private", registrationCheck: answers, registrationCheckedOn: "2026-02-01", ...over });

describe("savedCheck", () => {
  it("is null until a check is saved, or if its answers can't be read", () => {
    expect(savedCheck(org({ registrationCheck: null, registrationCheckedOn: null }), "2026-03-01")).toBeNull();
    expect(savedCheck(org({ registrationCheck: { ...answers, staff: "lots" } }), "2026-03-01")).toBeNull();
  });

  it("relies on an exemption for a year", () => {
    expect(savedCheck(org(), "2027-02-01")).toMatchObject({ exempt: true, outOfDate: false });
    expect(savedCheck(org(), "2027-02-02")).toMatchObject({ exempt: false, outOfDate: true });
  });

  it("follows the organisation's type in Settings", () => {
    expect(savedCheck(org({ kind: "charity" }), "2026-03-01")).toMatchObject({ exempt: false, result: { outcome: "odpc_expects" } });
  });
});

describe("registrationTodo", () => {
  const todo = (over = {}, today = "2026-03-01") => registrationTodo(savedCheck(org(over), today), []);
  it("asks only what's left to do", () => {
    expect(registrationTodo(null, [])).toMatchObject({ href: "/registrations" });
    expect(todo()).toBeNull();
    expect(todo({}, "2027-03-01")).toMatchObject({ href: "/registrations/check" });
    expect(todo({ kind: "public" })).toMatchObject({ href: "/registrations/new" });
  });

  it("puts a new check before applying for a draft, once the old one is out of date", () => {
    const current = savedCheck(org(), "2026-03-01");
    const stale = savedCheck(org(), "2027-03-01");
    expect(registrationTodo(stale, ["not_started"])).toMatchObject({ href: "/registrations/check" });
    expect(registrationTodo(stale, ["expired", "not_started"])).toMatchObject({ href: "/registrations/check" });
    for (const check of [null, current]) expect(registrationTodo(check, ["not_started"])).toBeNull();
    expect(registrationTodo(stale, ["active"])).toBeNull();
    expect([null, current, stale].map(applyForDrafts)).toEqual([true, false, false]);
    expect(applyForDrafts(savedCheck(org({ kind: "public" }), "2026-03-01"))).toBe(true);
  });

  it("tells drafts from applications and certificates", () => {
    expect([[], ["not_started"], ["not_started", "applied"], ["expired"]].map((s) => nothingFiled(s as never))).toEqual([true, true, false, false]);
  });
});

describe("saveRegistrationCheck", () => {
  const form = (over: Record<string, string | string[]> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ kind: "private", ...answers, purposes: ["none"], ...over })) for (const x of [v].flat()) f.append(k, x);
    return f;
  };
  const save = (over = {}) => saveRegistrationCheck(undefined, form(over));
  const stored = async () => (await ctx.db.select().from(organizations).where(eq(organizations.id, ctx.org.id)))[0];

  beforeEach(async () => {
    ctx.db = await openTestDb();
    const [u] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "Owner", passwordHash: "scrypt$x" }).returning({ id: users.id });
    const [o] = await ctx.db.insert(organizations).values({ name: "Duka", sector: "other", size: "micro_small" }).returning({ id: organizations.id });
    await ctx.db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
    ctx.user = { id: u.id };
    ctx.org = { id: o.id };
    ctx.role = "owner";
  });

  it("saves the answers and logs what they found", async () => {
    await expect(save()).rejects.toThrow("redirect /registrations");
    expect(await stored()).toMatchObject({ kind: "private", registrationCheck: answers, registrationCheckedOn: todayInKenya() });
    expect((await ctx.db.select().from(activityLog)).map((a) => a.summary)).toEqual(["saved the registration check (probably exempt)"]);
  });

  it("changes the type in Settings for an owner, and logs that too", async () => {
    await expect(save({ kind: "charity", purposes: ["health", "insurance"] })).rejects.toThrow("redirect");
    expect(await stored()).toMatchObject({ kind: "charity", registrationCheck: { purposes: ["health", "insurance"] } });
    expect((await ctx.db.select().from(activityLog)).map((a) => a.area).sort()).toEqual(["organization", "registration"]);
  });

  it("lets a member save a check, but not change the type", async () => {
    ctx.role = "member";
    expect(await save({ kind: "charity" })).toMatchObject({ message: expect.stringContaining("Ask an owner or admin"), values: { kind: "charity" } });
    expect(await stored()).toMatchObject({ kind: "private", registrationCheck: null });
    await expect(save()).rejects.toThrow("redirect");
  });

  it("refuses missing or contradictory answers", async () => {
    expect(await save({ purposes: [] })).toMatchObject({ message: expect.stringContaining("None of these") });
    expect(await save({ purposes: ["none", "health"] })).toMatchObject({ message: expect.stringContaining("None of these") });
    expect(await save({ staff: "" })).toMatchObject({ message: "Choose how many staff it has." });
    expect((await stored()).registrationCheck).toBeNull();
  });

  it("refuses once the organisation is deleted", async () => {
    await ctx.db.update(organizations).set({ deletedAt: new Date() });
    expect(await save()).toMatchObject({ message: "This organisation has been deleted." });
    expect((await stored()).registrationCheck).toBeNull();
  });
});
