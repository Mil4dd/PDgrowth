import { hashSecret } from "@/lib/auth";
import { db } from "@/lib/db";

const limits = {
  password: { maximum: 10, windowMs: 15 * 60_000 },
  otp: { maximum: 3, windowMs: 10 * 60_000 },
};
let nextCleanupAt = 0;

export async function reserveAuthAttempt(scope: keyof typeof limits, phone: string) {
  const now = Date.now();
  const { maximum, windowMs } = limits[scope];
  const expiresAt = (Math.floor(now / windowMs) + 1) * windowMs;
  if (now >= nextCleanupAt) {
    nextCleanupAt = now + 60 * 60_000;
    await db.authRateBucket.deleteMany({ where: { expiresAt: { lte: new Date(now) } } });
  }
  const key = hashSecret(`auth-rate:${scope}:${phone}:${expiresAt}`);
  const bucket = await db.authRateBucket.upsert({
    where: { key },
    create: { key, expiresAt: new Date(expiresAt) },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  return { allowed: bucket.count <= maximum, retryAfter: Math.ceil((expiresAt - now) / 1000), key };
}
