import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { openTestDb } from "./helpers/db";

// The action reads the app's db and session; point them at an in-memory database and a fixed signed-in owner.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, user: { id: "", name: "owner" }, org: { id: "" } }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/session", () => ({ requireActiveOrg: async () => ({ user: ctx.user, org: ctx.org, role: "owner" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock("next/server", () => ({ after: vi.fn() }));

const { saveSubjectRequest } = await import("@/app/actions/subject-requests");
const { activityLog, memberships, organizations, subjectRequests, users } = schema;

const current = async () => (await ctx.db.select().from(subjectRequests))[0];
const summaries = async () => (await ctx.db.select().from(activityLog)).map((a) => a.summary);

/** Submits the form; an edit is made on the latest version unless `updatedAt` says otherwise. */
const save = async (fields: Record<string, string>) => {
  const f = new FormData();
  const base = { kind: "erasure", receivedOn: "2026-09-01", requesterName: "Peter Kamau", details: "Remove me from the SMS list." };
  if (fields.id) f.set("updatedAt", (await current()).updatedAt.toISOString());
  for (const [k, v] of Object.entries({ ...base, ...fields })) f.set(k, v);
  return saveSubjectRequest(undefined, f);
};

const done = { outcome: "completed", respondedOn: "2026-09-03", response: "Removed." };
const told = { thirdParties: "told", thirdPartiesToldOn: "2026-09-04", thirdPartiesNotes: "SMS provider, by email." };

beforeEach(async () => {
  ctx.db = await openTestDb();
  const [u] = await ctx.db.insert(users).values({ email: "owner@sunrise.ke", name: "owner", passwordHash: "scrypt$x" }).returning({ id: users.id });
  const [o] = await ctx.db.insert(organizations).values({ name: "Sunrise", sector: "education", size: "micro_small" }).returning({ id: organizations.id });
  await ctx.db.insert(memberships).values({ orgId: o.id, userId: u.id, role: "owner" });
  ctx.user.id = u.id;
  ctx.org = { id: o.id };
  await expect(save({})).rejects.toThrow("redirect:/requests/");
});

it("records that third parties were told, and keeps it when a form doesn't ask", async () => {
  const { id } = await current();
  await expect(save({ id, ...done, ...told })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject(told);
  expect((await summaries()).at(-1)).toMatch(/whether third parties were told, third parties told on, notes on third parties/);

  await expect(save({ id, ...done, channel: "Email" })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ ...told, channel: "Email" });
});

it("asks again when the kind of request changes", async () => {
  const { id } = await current();
  await expect(save({ id, ...done, ...told })).rejects.toThrow("redirect:");
  await expect(save({ id, ...done, ...told, kind: "restriction" })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ kind: "restriction", thirdParties: null, thirdPartiesToldOn: null, thirdPartiesNotes: told.thirdPartiesNotes });
});

it("doesn't check a date it's about to clear, but still checks one it keeps", async () => {
  const { id } = await current();
  await expect(save({ id, ...told })).rejects.toThrow("redirect:");
  // Received after the day recorded for telling them about the erasure.
  const later = { id, ...told, receivedOn: "2026-09-05" };
  expect((await save(later))?.errors).toHaveProperty("thirdPartiesToldOn");
  await expect(save({ ...later, kind: "restriction" })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ kind: "restriction", receivedOn: "2026-09-05", thirdParties: null, thirdPartiesToldOn: null });
});

it("keeps the dates a restriction was lifted only while there is a restriction", async () => {
  const { id } = await current();
  const restricted = { ...done, outcome: "restricted", response: "Needed for the fees case." };
  const lift = { liftToldOn: "2026-09-20", liftedOn: "2026-09-21", liftNotes: "Case settled; told by email." };
  await expect(save({ id, ...restricted })).rejects.toThrow("redirect:");
  expect((await summaries()).at(-2)).toMatch(/restricted instead, as it's needed as evidence on 3 Sept 2026/);
  await expect(save({ id, ...restricted, ...lift })).rejects.toThrow("redirect:");
  await expect(save({ id, ...restricted, channel: "Email" })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ ...lift, channel: "Email" });

  // Dates about to go aren't checked.
  await expect(save({ id, ...done, ...lift, liftedOn: "2026-08-01" })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ outcome: "completed", liftToldOn: null, liftedOn: null, liftNotes: lift.liftNotes });
});

it("keeps who reconsidered a decision when the form doesn't ask", async () => {
  const { id } = await current();
  const review = { reviewedBy: "Head of credit", reviewConsidered: "Payslips." };
  await expect(save({ id, ...done, kind: "automated", response: "Loan approved.", ...review })).rejects.toThrow("redirect:");
  expect((await summaries()).join("\n")).toMatch(/the automated decision review request received 1 Sept 2026/);
  await expect(save({ id, ...done, response: "Loan approved." })).rejects.toThrow("redirect:");
  expect(await current()).toMatchObject({ kind: "erasure", ...review });
});

it("refuses a save made on an older version, without losing what was typed", async () => {
  const { id, updatedAt } = await current();
  await ctx.db.update(subjectRequests).set({ updatedAt: new Date(updatedAt.getTime() - 60_000) }).where(eq(subjectRequests.id, id));
  const opened = (await current()).updatedAt.toISOString();
  // Saving with no changes leaves the version alone, so it can't get someone else refused.
  await expect(save({ id })).rejects.toThrow("redirect:");
  expect((await current()).updatedAt.toISOString()).toBe(opened);

  await expect(save({ id, ...done, ...told })).rejects.toThrow("redirect:");
  const refused = await save({ id, channel: "Letter", updatedAt: opened });
  expect(refused).toMatchObject({ message: expect.stringMatching(/changed this since/), values: { channel: "Letter" } });
  expect(await current()).toMatchObject({ outcome: "completed", channel: "", ...told });
});
