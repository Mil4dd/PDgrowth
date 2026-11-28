import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createOtpCode, hashSecret, normalizePhone } from "@/lib/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { phone?: string; mode?: "login" | "register" } | null;
  const phone = normalizePhone(body?.phone ?? "");
  if (!phone || !body?.mode) return NextResponse.json({ error: "شماره موبایل معتبر نیست." }, { status: 400 });

  const existingUser = await db.user.findUnique({ where: { phone }, select: { id: true, status: true } });
  if (body.mode === "register" && existingUser) return NextResponse.json({ error: "این شماره قبلاً ثبت‌نام کرده است؛ وارد شوید." }, { status: 409 });
  if (body.mode === "login" && !existingUser) return NextResponse.json({ error: "حسابی با این شماره پیدا نشد؛ ابتدا ثبت‌نام کنید." }, { status: 404 });
  if (existingUser?.status === "SUSPENDED" || existingUser?.status === "ARCHIVED") return NextResponse.json({ error: "دسترسی این حساب غیرفعال است." }, { status: 403 });

  const recent = await db.otpChallenge.count({ where: { phone, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 3) return NextResponse.json({ error: "تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر تلاش کنید." }, { status: 429 });

  const code = createOtpCode();
  const challenge = await db.otpChallenge.create({ data: { phone, purpose: body.mode === "register" ? "SIGN_UP" : "SIGN_IN", codeHash: hashSecret(code), expiresAt: new Date(Date.now() + 2 * 60_000) } });
  if (process.env.OTP_MODE === "console" && process.env.NODE_ENV !== "production") console.info(`[PDgrowth OTP] ${phone}: ${code}`);
  return NextResponse.json({ challengeId: challenge.id, expiresIn: 120 });
}
