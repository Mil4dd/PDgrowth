import { createHash, randomBytes, randomInt, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import type { Prisma } from "../../generated/prisma/client";

export const SESSION_COOKIE = "pdgrowth_session";
const SESSION_DAYS = 30;
const derivePassword = promisify(scrypt);

export function normalizePhone(value: string) {
  const latin = value.replace(/[۰-۹]/g, (char) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(char))).replace(/\D/g, "");
  if (/^09\d{9}$/.test(latin)) return `+98${latin.slice(1)}`;
  if (/^989\d{9}$/.test(latin)) return `+${latin}`;
  if (/^9\d{9}$/.test(latin)) return `+98${latin}`;
  return null;
}

export function hashSecret(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return createHash("sha256").update(`${secret}:${value}`).digest("hex");
}

export function createOtpCode() {
  return randomInt(100000, 1000000).toString();
}

export function isConsoleOtpEnabled() {
  return process.env.NODE_ENV === "development" && process.env.OTP_MODE === "console";
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, expectedHex] = stored.split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHex) return false;
  const actual = await derivePassword(password, salt, 64) as Buffer;
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createSession(userId: string, tx: Prisma.TransactionClient) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  const requestHeaders = await headers();
  await tx.session.create({ data: { userId, tokenHash: hashSecret(token), expiresAt, userAgent: requestHeaders.get("user-agent")?.slice(0, 500) } });
  return { token, expiresAt };
}

export async function setSessionCookie({ token, expiresAt }: Awaited<ReturnType<typeof createSession>>) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashSecret(token) },
    select: {
      revokedAt: true, expiresAt: true,
      user: { select: { id: true, role: true, status: true, deletedAt: true, firstName: true, lastName: true, phone: true } },
    },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.deletedAt || session.user.status !== "ACTIVE") return null;
  return session.user;
}

export function rolePath(role: "ADMIN" | "SUPPORT" | "DOCTOR" | "GUARDIAN") {
  return `/panel/${role.toLowerCase()}`;
}

export async function hasPassword(userId: string) {
  return (await db.user.count({ where: { id: userId, passwordHash: { not: null } } })) > 0;
}
