import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { expect, test, vi } from "vitest";
import { openTestDb } from "./helpers/db";
import { kingaAuth, signOut } from "@/lib/better-auth";
import { sessions, users } from "@/db/schema";
import { hashPassword, MAX_PASSWORD_LENGTH } from "@/lib/password";
import { issueResetToken, resetPassword } from "@/lib/password-reset";
import { newToken, hashToken } from "@/lib/tokens";

test("existing credentials, signed cookies and server-side revocation", async () => {
  const db = await openTestDb();
  const auth = kingaAuth(db, "http://localhost:3000", newToken());
  const body = { email: "owner@example.com", password: "long test password" };
  await db.insert(users).values({ name: "Owner", email: body.email, passwordHash: await hashPassword(body.password) });
  await expect(auth.api.signInEmail({ body: { ...body, password: "wrong" } })).rejects.toMatchObject({ status: "UNAUTHORIZED" });
  const result = await auth.api.signInEmail({ body, returnHeaders: true });
  const cookie = result.headers.get("set-cookie")!.split(";")[0];
  const headers = new Headers({ cookie });
  const dashboard = "http://localhost:3000/dashboard";
  expect(proxy(new NextRequest(dashboard, { headers })).status).toBe(200);
  expect(proxy(new NextRequest(dashboard, { headers: { cookie: "session=legacy" } })).status).toBe(307);
  const [row] = await db.select().from(sessions);
  expect(row.id).toBe(hashToken(result.response.token));
  expect(await auth.api.getSession({ headers: { cookie: "session=" + result.response.token } })).toBeNull();
  expect(await auth.api.getSession({ headers: { cookie: cookie + "x" } })).toBeNull();
  expect((await auth.api.getSession({ headers }))?.user.email).toBe(body.email);
  expect((await auth.api.getSession({ headers }))?.session.id).toBe(row.id);
  await auth.api.signOut({ headers });
  expect(await db.select().from(sessions)).toHaveLength(0);
  expect(await auth.api.getSession({ headers })).toBeNull();
  const again = await auth.api.signInEmail({ body, returnHeaders: true });
  const old = { cookie: again.headers.get("set-cookie")!.split(";")[0] };
  const token = await issueResetToken(db, row.userId, body.email);
  await resetPassword(db, token, await hashPassword("a different password"));
  expect(await auth.api.getSession({ headers: old })).toBeNull();
  await expect(auth.api.signInEmail({ body })).rejects.toMatchObject({ status: "UNAUTHORIZED" });
}, 60000);

test("accepts the longest password the app allows, and keeps the session if signing out fails", async () => {
  const db = await openTestDb();
  const auth = kingaAuth(db, "http://localhost:3000", newToken());
  const body = { email: "long@example.com", password: "x".repeat(MAX_PASSWORD_LENGTH) };
  await db.insert(users).values({ name: "Long", email: body.email, passwordHash: await hashPassword(body.password) });
  const signedIn = await auth.api.signInEmail({ body, returnHeaders: true });
  const headers = new Headers({ cookie: signedIn.headers.get("set-cookie")!.split(";")[0] });

  const failing = vi.spyOn(db, "delete").mockImplementation(() => { throw new Error("database down"); });
  await expect(signOut(db, auth, headers)).rejects.toThrow("database down");
  failing.mockRestore();
  expect(await auth.api.getSession({ headers })).not.toBeNull();

  const out = await signOut(db, auth, headers);
  expect(out.headers.get("set-cookie")).toMatch(/max-age=0/i);
  expect(await db.select().from(sessions)).toHaveLength(0);
}, 60000);
