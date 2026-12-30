import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { memberships, organizations, users } from "@/db/schema";
import { accessFor } from "./plans";
import { isStaff } from "./staff";
import { nextCookies } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { kingaAuth, signOut } from "./better-auth";
import { MAX_PASSWORD_LENGTH } from "./password";

let instance: ReturnType<typeof kingaAuth> | undefined;
function auth() {
  return instance ??= kingaAuth(db, process.env.APP_URL || "http://localhost:3000",
    process.env.BETTER_AUTH_SECRET ?? "", [nextCookies()]);
}

export async function signIn(email: string, password: string, expectedId?: string) {
  // No account has one this long, and Better Auth throws rather than calling it wrong.
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  try {
    const result = await auth().api.signInEmail({ body: { email, password }, headers: await headers() });
    if (expectedId && result.user.id !== expectedId) {
      await destroySession();
      return false;
    }
    return true;
  } catch (error) {
    if (error instanceof APIError && error.status === "UNAUTHORIZED") return false;
    throw error;
  }
}

// Reauthenticate after a committed signup, invitation, or password reset.
export async function createSession(userId: string, password: string) {
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (!user || !(await signIn(user.email, password, userId))) redirect("/login");
}

export async function destroySession() {
  await signOut(db, auth(), await headers());
}

const current = cache(async () => {
  // Read request data before resolving runtime secrets during prerendering.
  const requestHeaders = await headers();
  return auth().api.getSession({ headers: requestHeaders });
});

export async function currentSessionId() {
  return (await current())?.session.id ?? null;
}

export const getCurrentUser = cache(async () => {
  const session = await current();
  if (!session) return null;
  const [row] = await db.select().from(users).where(eq(users.id, session.user.id));
  if (!row) return null;
  const { passwordHash: _omit, ...user } = row;
  return user;
});

/**
 * The signed-in user and their organisation. Redirects to /login if signed
 * out, to /verify-email until they confirm their address, or to /no-organisation
 * if they don't belong to one (e.g. they were removed from the team). Every data access in the app is scoped by the returned `org.id`.
 */
export const requireOrgContext = cache(async () => {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify-email");
  const [row] = await db
    .select({ org: organizations, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.orgId))
    .where(eq(memberships.userId, user.id))
    .orderBy(memberships.createdAt)
    .limit(1);
  if (!row) redirect("/no-organisation");
  return { user, org: row.org, role: row.role };
});

/**
 * requireOrgContext() for actions that change records. Once the trial or paid
 * period has lapsed, sends the user to the billing page instead. Breaches,
 * the team and settings don't use this, so they keep working.
 */
export async function requireActiveOrg() {
  const ctx = await requireOrgContext();
  if (accessFor(ctx.org).state === "lapsed") redirect("/billing?lapsed=1");
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireOrgContext();
  if (ctx.role === "member") throw new Error("Only owners and admins can do this.");
  return ctx;
}

/**
 * The signed-in Kinga staff member (see lib/staff), for /staff. Sends anyone
 * signed out to sign in, and shows anyone else a 404. Call it in every staff
 * page and action, not just the layout.
 */
export const requireStaff = cache(async () => {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/staff");
  if (!isStaff(user)) notFound();
  return user;
});
