import { NextResponse } from "next/server";
import { createSession, hashSecret, rolePath } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { challengeId?: string; code?: string } | null;
  if (!body?.challengeId || !/^\d{6}$/.test(body.code ?? "")) return NextResponse.json({ error: "کد تأیید باید ۶ رقم باشد." }, { status: 400 });
  const challenge = await db.otpChallenge.findUnique({ where: { id: body.challengeId } });
  if (!challenge || challenge.consumedAt || challenge.expiresAt <= new Date()) return NextResponse.json({ error: "کد منقضی یا مصرف شده است." }, { status: 400 });
  if (challenge.attempts >= challenge.maxAttempts) return NextResponse.json({ error: "تعداد تلاش‌های مجاز تمام شده است." }, { status: 429 });
  if (challenge.codeHash !== hashSecret(body.code!)) {
    await db.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    return NextResponse.json({ error: "کد واردشده صحیح نیست." }, { status: 400 });
  }

  let user = await db.user.findUnique({ where: { phone: challenge.phone } });
  if (challenge.purpose === "SIGN_UP" && !user) {
    user = await db.user.create({ data: { phone: challenge.phone, phoneVerifiedAt: new Date(), role: "GUARDIAN", status: "ACTIVE", firstName: "", lastName: "", auditEvents: { create: { action: "USER_REGISTERED", entityType: "User" } } } });
  }
  if (!user) return NextResponse.json({ error: "حساب کاربری پیدا نشد." }, { status: 404 });
  await db.$transaction([
    db.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } }),
    db.user.update({ where: { id: user.id }, data: { phoneVerifiedAt: new Date() } }),
    db.auditLog.create({ data: { actorId: user.id, action: "AUTH_OTP_VERIFIED", entityType: "User", entityId: user.id } }),
  ]);
  await createSession(user.id);
  return NextResponse.json({ redirectTo: rolePath(user.role) });
}
