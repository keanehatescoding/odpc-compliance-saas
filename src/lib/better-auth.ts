import { betterAuth } from "better-auth";
import { createAdapterFactory, type CleanedWhere } from "better-auth/adapters";
import { and, eq, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashPassword, MAX_PASSWORD_LENGTH, verifyPassword } from "./password";
import { hashToken } from "./tokens";

function unsupported(): never {
  throw new Error("Unsupported Kinga authentication query");
}

function key(where: CleanedWhere[], field: string) {
  const [w] = where;
  if (where.length !== 1 || w.field !== field || w.operator !== "eq" || typeof w.value !== "string") unsupported();
  return w.value;
}

function profile(u: typeof users.$inferSelect) {
  return { id: u.id, name: u.name, email: u.email, emailVerified: !!u.emailVerifiedAt,
    createdAt: u.createdAt, updatedAt: u.updatedAt, image: null };
}

/**
 * Signs out the session in `headers`. Better Auth only logs a failed delete and
 * still clears the cookie, so the row goes first: if that fails, this throws and
 * nobody is told they're signed out while their session still works.
 */
export async function signOut(db: Db, auth: ReturnType<typeof kingaAuth>, headers: Headers) {
  const current = await auth.api.getSession({ headers });
  if (current) await db.delete(sessions).where(eq(sessions.id, current.session.id));
  return auth.api.signOut({ headers, returnHeaders: true });
}

// Server-only API. Only support credential sign-in, fixed sessions and logout.
// Keep one password source and the same token digests used by reset and deletion.
export function kingaAuth(db: Db, baseURL: string, secret: string, plugins: import("better-auth").BetterAuthPlugin[] = []) {
  if (secret.length < 32) throw new Error("Set BETTER_AUTH_SECRET to at least 32 random characters");
  async function lookup(model: string, where: CleanedWhere[]) {
    if (model === "user") {
      const address = key(where, "email");
      const [u] = await db.select().from(users).where(eq(sql`lower(${users.email})`, address));
      return u ? { ...profile(u), account: [{ id: u.id, userId: u.id, providerId: "credential",
        accountId: u.id, password: u.passwordHash, createdAt: u.createdAt, updatedAt: u.updatedAt }] } : null;
    }
    if (model !== "session") unsupported();
    const token = key(where, "token");
    const [row] = await db.select({ session: sessions, user: users }).from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId)).where(eq(sessions.id, hashToken(token)));
    return row ? { ...row.session, token, updatedAt: row.session.createdAt, user: profile(row.user) } : null;
  }
  return betterAuth({
    baseURL, secret, plugins,
    advanced: { database: { joins: true } },
    session: { expiresIn: 30 * 86400, disableSessionRefresh: true },
    emailAndPassword: { enabled: true, disableSignUp: true, maxPasswordLength: MAX_PASSWORD_LENGTH, password: {
      hash: hashPassword, verify: ({ password, hash }) => verifyPassword(password, hash),
    } },
    database: createAdapterFactory({
      config: { adapterId: "kinga", supportsDates: true, supportsBooleans: true },
      adapter: () => ({
        async create({ model, data }) {
          if (model !== "session") unsupported();
          const id = hashToken(data.token);
          await db.insert(sessions).values({ id, userId: data.userId, expiresAt: data.expiresAt });
          await db.delete(sessions).where(and(eq(sessions.userId, data.userId), lt(sessions.expiresAt, new Date())));
          return { ...data, id };
        },
        async findOne<T>({ model, where }: { model: string; where: CleanedWhere[] }) {
          return await lookup(model, where) as T | null;
        },
        async findMany<T>({ model, where }: { model: string; where?: CleanedWhere[] }) {
          if (model !== "session") unsupported();
          const row = await lookup(model, where ?? []);
          return row ? [row as T] : [];
        },
        async delete({ model, where }) {
          if (model !== "session") unsupported();
          await db.delete(sessions).where(eq(sessions.id, hashToken(key(where, "token"))));
        },
        update: unsupported, updateMany: unsupported, deleteMany: unsupported, count: unsupported,
      }),
    }),
  });
}
