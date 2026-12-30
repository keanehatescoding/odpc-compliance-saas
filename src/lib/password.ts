import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const PARAMS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

/** The longest password anyone can set, so the longest worth checking. */
export const MAX_PASSWORD_LENGTH = 200;

/** Hash format: scrypt$N$r$p$saltB64$hashB64 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize("NFKC"), salt, KEYLEN, PARAMS);
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64"), hash.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return rejectSlowly(password);
  const expected = Buffer.from(hashB64, "base64");
  const [N, R, P] = [n, r, p].map(Number);
  // A malformed row should fail the login, not crash it.
  if (expected.length !== KEYLEN || ![N, R, P].every((x) => Number.isInteger(x) && x > 0)) return rejectSlowly(password);
  try {
    const actual = await scryptAsync(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), KEYLEN, {
      N,
      r: R,
      p: P,
      maxmem: PARAMS.maxmem,
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** For a hash no password matches, such as the "!" a restore sets. Takes as long as a real check, so login timing doesn't reveal that the account exists. */
async function rejectSlowly(password: string): Promise<false> {
  await verifyPassword(password, await getDummyHash());
  return false;
}

/** A precomputed hash to verify against when the user doesn't exist, so login timing doesn't reveal which emails are registered. */
let dummyHash: Promise<string> | undefined;
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  return dummyHash;
}
