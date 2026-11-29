import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createOtpCode, hashSecret, isConsoleOtpEnabled, normalizePhone } from "@/lib/auth";
import { reserveAuthAttempt } from "@/lib/auth-rate-limit";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { phone?: string; mode?: "login" | "register" } | null;
  const phone = typeof body?.phone === "string" && body.phone.length <= 64 ? normalizePhone(body.phone) : null;
  if (!phone || (body?.mode !== "login" && body?.mode !== "register")) return NextResponse.json({ error: "شماره موبایل یا نوع درخواست معتبر نیست." }, { status: 400 });

  if (!isConsoleOtpEnabled()) {
    return NextResponse.json({ error: "ارسال کد پیامکی فعلاً در دسترس نیست." }, { status: 503 });
  }

  const attempt = await reserveAuthAttempt("otp", phone);
  if (!attempt.allowed) return NextResponse.json({ error: "تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر تلاش کنید." }, { status: 429, headers: { "Retry-After": String(attempt.retryAfter) } });
  const existingUser = await db.user.findUnique({ where: { phone }, select: { status: true, deletedAt: true } });
  const eligible = body.mode === "register" ? !existingUser : existingUser?.status === "ACTIVE" && !existingUser.deletedAt;

  const code = createOtpCode();
  const challenge = await db.otpChallenge.create({ data: {
    phone, purpose: body.mode === "register" ? "SIGN_UP" : "SIGN_IN",
    codeHash: hashSecret(eligible ? code : `undeliverable:${crypto.randomUUID()}`),
    expiresAt: new Date(Date.now() + 2 * 60_000),
  }, select: { id: true } });
  if (eligible) console.info(`[PDgrowth OTP] شماره منتهی به ${phone.slice(-4)}: ${code}`);
  return NextResponse.json({ challengeId: challenge.id, expiresIn: 120 });
}
