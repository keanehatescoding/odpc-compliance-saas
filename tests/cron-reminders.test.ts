import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import type { SendEmail } from "@/lib/email";
import { openTestDb } from "./helpers/db";

// The endpoint uses the app's db and mail server; point them at an in-memory database and a stand-in.
const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db, send: undefined as unknown as SendEmail }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));
vi.mock("@/lib/email", async (original) => ({ ...(await original<typeof import("@/lib/email")>()), createEmailSender: () => ctx.send }));

const { GET } = await import("@/app/api/cron/reminders/route");
const { memberships, organizations, policies, users } = schema;
const HOUR = 60 * 60 * 1000;

const run = (secret = "s3cret") => GET(new Request("http://localhost/api/cron/reminders", { headers: { authorization: `Bearer ${secret}` } }));

beforeEach(async () => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  vi.stubEnv("PAYSTACK_SECRET_KEY", "");
  ctx.db = await openTestDb();
  // Their trial has just ended, so an email to both owners is due.
  const [org] = await ctx.db
    .insert(organizations)
    .values({ name: "Sunrise Academy", sector: "education", size: "micro_small", trialEndsAt: new Date(Date.now() - HOUR) })
    .returning({ id: organizations.id });
  for (const email of ["owner@sunrise.ke", "gone@sunrise.ke"]) {
    const [u] = await ctx.db.insert(users).values({ email, name: "Wanjiku", passwordHash: "x", emailVerifiedAt: new Date() }).returning({ id: users.id });
    await ctx.db.insert(memberships).values({ orgId: org.id, userId: u.id, role: "owner" });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("logs a failure on the server, as it's reported only once and the caller may not keep the response", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  ctx.send = async () => ({ rejected: ["gone@sunrise.ke"] });
  expect((await run()).status).toBe(500);
  expect(logged).toHaveBeenCalledTimes(1);
  expect(logged.mock.calls[0].join(" ")).toMatch(/billing had failures: .*gone@sunrise\.ke/);
  expect((await run()).status).toBe(200);
  expect(logged).toHaveBeenCalledTimes(1);
});

it("logs nothing when every email goes", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  ctx.send = async () => {};
  const res = await run();
  expect(res.status).toBe(200);
  expect((await res.json()).billing.sent).toHaveLength(1);
  expect(logged).not.toHaveBeenCalled();
});

it("sends review reminders", async () => {
  const [org] = await ctx.db.update(organizations).set({ trialEndsAt: new Date(Date.now() + 1000 * HOUR) }).returning({ id: organizations.id });
  await ctx.db.insert(policies).values({ orgId: org.id, title: "Retention schedule", kind: "data_protection", approvedOn: "2026-01-01", reviewOn: "2026-06-01" });
  ctx.send = async () => {};
  expect((await (await run()).json()).reviews.sent).toMatchObject([{ orgId: org.id, items: 1 }]);
});

it("refuses a wrong secret without running", async () => {
  ctx.send = vi.fn();
  expect((await run("nope")).status).toBe(401);
  expect(ctx.send).not.toHaveBeenCalled();
});
