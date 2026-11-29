import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createSession, hashSecret, isConsoleOtpEnabled, rolePath, setSessionCookie } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  if (!isConsoleOtpEnabled()) return NextResponse.json({ error: "تأیید کد پیامکی فعلاً در دسترس نیست." }, { status: 503 });
  const body = await request.json().catch(() => null) as { challengeId?: string; code?: string } | null;
  if (typeof body?.challengeId !== "string" || body.challengeId.length > 64 || typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) return NextResponse.json({ error: "کد تأیید باید ۶ رقم باشد." }, { status: 400 });
  const challenge = await db.otpChallenge.findUnique({ where: { id: body.challengeId } });
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) return NextResponse.json({ error: "کد منقضی یا مصرف شده است." }, { status: 400 });
  if (challenge.attempts >= challenge.maxAttempts) return NextResponse.json({ error: "تعداد تلاش‌های مجاز تمام شده است." }, { status: 429 });
  const available = { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: challenge.maxAttempts } };
  const expected = Buffer.from(challenge.codeHash, "hex");
  const submitted = Buffer.from(hashSecret(body.code), "hex");
  if (expected.length !== submitted.length || !timingSafeEqual(expected, submitted)) {
    await db.otpChallenge.updateMany({ where: available, data: { attempts: { increment: 1 } } });
    return NextResponse.json({ error: "کد واردشده صحیح نیست." }, { status: 400 });
  }

  const result = await db.$transaction(async (tx) => {
    const now = new Date();
    const consumed = await tx.otpChallenge.updateMany({ where: { ...available, expiresAt: { gt: now } }, data: { consumedAt: now } });
    if (consumed.count !== 1) return null;
    const existing = await tx.user.findUnique({ where: { phone: challenge.phone } });
    if (challenge.purpose === "SIGN_UP" && existing) return null;
    if (challenge.purpose === "SIGN_IN" && (!existing || existing.deletedAt || existing.status !== "ACTIVE")) return null;
    if (challenge.purpose !== "SIGN_UP" && challenge.purpose !== "SIGN_IN") return null;
    const account = existing
      ? await tx.user.update({ where: { id: existing.id }, data: { phoneVerifiedAt: now } })
      : await tx.user.create({ data: { phone: challenge.phone, phoneVerifiedAt: now, role: "GUARDIAN", status: "ACTIVE", firstName: "", lastName: "", auditEvents: { create: { action: "USER_REGISTERED", entityType: "User" } } } });
    await tx.auditLog.create({ data: { actorId: account.id, action: "AUTH_OTP_VERIFIED", entityType: "User", entityId: account.id } });
    return { role: account.role, session: await createSession(account.id, tx) };
  }, { isolationLevel: "Serializable" }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && (error.code === "P2034" || error.code === "P2002")) return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "کد یا حساب کاربری معتبر نیست." }, { status: 400 });
  await setSessionCookie(result.session);
  return NextResponse.json({ redirectTo: rolePath(result.role) });
}
