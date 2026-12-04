import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { masterKeyPath } from "./config";

// AES-256-GCM envelope: base64(iv[12] | tag[16] | ciphertext).
const ALGO = "aes-256-gcm";
const KEY_BYTES = 32;

let cachedKey: Buffer | null = null;

/**
 * Load the master key from secrets/master.key, creating it on first use.
 * The key lives outside the data directory so a copied database alone
 * does not expose stored credentials.
 */
export function getMasterKey(): Buffer {
  if (cachedKey) return cachedKey;
  const keyPath = masterKeyPath();
  if (!fs.existsSync(keyPath)) {
    fs.mkdirSync(path.dirname(keyPath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(keyPath, crypto.randomBytes(KEY_BYTES).toString("base64"), { mode: 0o600 });
  }
  const key = Buffer.from(fs.readFileSync(keyPath, "utf8").trim(), "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(`Master key at ${keyPath} is invalid (expected ${KEY_BYTES} bytes).`);
  }
  cachedKey = key;
  return key;
}

export function encryptSecret(plaintext: string, key: Buffer = getMasterKey()): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
}

export function decryptSecret(envelope: string, key: Buffer = getMasterKey()): string {
  const buf = Buffer.from(envelope, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ct = buf.subarray(28);
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}
