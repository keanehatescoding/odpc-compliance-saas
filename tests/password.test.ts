import { scrypt } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { getDummyHash, hashPassword, verifyPassword } from "@/lib/password";

vi.mock("node:crypto", async (original) => {
  const crypto = await original<typeof import("node:crypto")>();
  return { ...crypto, scrypt: vi.fn(crypto.scrypt) };
});

describe("passwords", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong horse battery", hash)).toBe(false);
  });

  it("rejects malformed stored hashes instead of throwing", async () => {
    const [, , , , salt, key] = (await hashPassword("pw-1234567")).split("$");
    for (const bad of ["", "scrypt$x$8$1$" + salt + "$" + key, "scrypt$1000$8$1$" + salt + "$" + key, `scrypt$32768$8$1$${salt}$AAAA`]) {
      await expect(verifyPassword("pw-1234567", bad)).resolves.toBe(false);
    }
  });

  it("does the same work for an unusable hash as for an unknown email", async () => {
    const [, , , , salt] = (await getDummyHash()).split("$");
    for (const stored of [await getDummyHash(), "!", `scrypt$32768$8$1$${salt}$AAAA`]) {
      vi.mocked(scrypt).mockClear();
      expect(await verifyPassword("pw-1234567", stored)).toBe(false);
      expect(vi.mocked(scrypt)).toHaveBeenCalledTimes(1);
      expect(vi.mocked(scrypt).mock.calls[0].slice(2, 4)).toEqual([64, expect.objectContaining({ N: 2 ** 15, r: 8, p: 1 })]);
    }
  });
});
