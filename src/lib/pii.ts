import { createCipheriv, createHmac, randomBytes } from "node:crypto";

function encryptionKey() {
  const encoded = process.env.PII_ENCRYPTION_KEY;
  if (!encoded) throw new Error("PII_ENCRYPTION_KEY is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("PII_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return key;
}

export function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (char) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(char)))
    .replace(/[٠-٩]/g, (char) => String("٠١٢٣٤٥٦٧٨٩".indexOf(char)))
    .replace(/\D/g, "");
}

export function isValidIranianNationalId(value: string) {
  const code = normalizeDigits(value);
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
  const sum = code.slice(0, 9).split("").reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const remainder = sum % 11;
  const checkDigit = remainder < 2 ? remainder : 11 - remainder;
  return checkDigit === Number(code[9]);
}

export function encryptNationalId(value: string) {
  const normalized = normalizeDigits(value);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function hashNationalId(value: string) {
  return createHmac("sha256", encryptionKey()).update(normalizeDigits(value)).digest("hex");
}
