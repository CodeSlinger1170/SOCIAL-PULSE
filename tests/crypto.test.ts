import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/crypto";

const key = crypto.randomBytes(32);

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a secret", () => {
    const envelope = encryptSecret("oauth-token-123", key);
    expect(decryptSecret(envelope, key)).toBe("oauth-token-123");
  });

  it("never stores the plaintext", () => {
    const envelope = encryptSecret("super-secret-value", key);
    expect(envelope).not.toContain("super-secret-value");
  });

  it("uses a fresh IV each time", () => {
    expect(encryptSecret("same", key)).not.toBe(encryptSecret("same", key));
  });

  it("rejects ciphertext tampered with", () => {
    const buf = Buffer.from(encryptSecret("value", key), "base64");
    buf[buf.length - 1] ^= 0xff;
    expect(() => decryptSecret(buf.toString("base64"), key)).toThrow();
  });

  it("rejects decryption with the wrong key", () => {
    const envelope = encryptSecret("value", key);
    expect(() => decryptSecret(envelope, crypto.randomBytes(32))).toThrow();
  });
});
