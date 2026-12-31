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

const { saveBreach } = await import("@/app/actions/breaches");
const { breaches, breachUpdates, memberships, organizations, users } = schema;

const save = (fields: Record<string, string>, listedData: string[] = []) => {
  const f = new FormData();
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
