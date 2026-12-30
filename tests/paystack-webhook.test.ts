import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/db";
import { openTestDb } from "./helpers/db";

const ctx = vi.hoisted(() => ({ db: undefined as unknown as Db }));
vi.mock("@/db", () => ({ get db() { return ctx.db; } }));

const { POST } = await import("@/app/api/paystack/webhook/route");

const KEY = "sk_test_x";
const SECRET = "whsec_a";
// A name outside ASCII, as the signature is over bytes.
const body = JSON.stringify({ event: "charge.success", data: { reference: "not-ours", status: "success", amount: 300000, currency: "KES", customer: { first_name: "Zoë" } } });
const legacy = { "x-paystack-signature": createHmac("sha512", KEY).update(body).digest("hex") };
const signed = (secret = SECRET) => {
  const t = Math.floor(Date.now() / 1000);
  return { "paystack-signature": `t=${t},v1=whk_1:${createHmac("sha512", secret).update(`${t}.${body}`).digest("hex")}` };
};
const post = (headers: Record<string, string>) => POST(new Request("http://localhost/api/paystack/webhook", { method: "POST", headers, body }));

beforeEach(async () => {
  vi.stubEnv("PAYSTACK_SECRET_KEY", KEY);
  vi.stubEnv("PAYSTACK_WEBHOOK_SECRET", "");
  ctx.db = await openTestDb();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("goes by the older signature until a signing secret is set", async () => {
  const res = await post(legacy);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ result: "unknown" });
  expect((await post({})).status).toBe(401);
  expect((await post(signed())).status).toBe(401);
});

it("goes only by the new signature once a signing secret is set", async () => {
  vi.stubEnv("PAYSTACK_WEBHOOK_SECRET", SECRET);
  const res = await post({ ...signed(), ...legacy });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ result: "unknown" });
  expect((await post(legacy)).status).toBe(401);
  expect((await post({ ...signed("whsec_other"), ...legacy })).status).toBe(401);
});

it("refuses webhooks when the signing secret is set but has no secret in it", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("PAYSTACK_WEBHOOK_SECRET", " , ");
  expect((await post({ ...signed(), ...legacy })).status).toBe(500);
  expect(logged.mock.calls[0].join(" ")).toContain("PAYSTACK_WEBHOOK_SECRET");
});

it("answers 503 when payments aren't set up", async () => {
  vi.stubEnv("PAYSTACK_SECRET_KEY", "");
  expect((await post(legacy)).status).toBe(503);
});
