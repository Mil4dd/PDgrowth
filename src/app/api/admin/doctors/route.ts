import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, normalizePhone } from "@/lib/auth";
import { toLatinDigits } from "@/lib/case-doctor";
import { db } from "@/lib/db";

function text(value: unknown, max: number) { return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : ""; }

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  const body = await request.json().catch(() => null) as { phone?: string; firstName?: string; lastName?: string; medicalCode?: string; specialty?: string } | null;
  const phone = normalizePhone(body?.phone ?? "");
  const firstName = text(body?.firstName, 60);
  const lastName = text(body?.lastName, 80);
  const medicalCode = toLatinDigits(text(body?.medicalCode, 12));
  const specialty = text(body?.specialty, 80) || null;
  if (!phone) return NextResponse.json({ error: "شماره موبایل پزشک معتبر نیست." }, { status: 400 });
  if (!firstName || !lastName) return NextResponse.json({ error: "نام و نام خانوادگی پزشک را وارد کنید." }, { status: 400 });
  if (!/^\d{4,10}$/.test(medicalCode)) return NextResponse.json({ error: "کد نظام پزشکی باید بین ۴ تا ۱۰ رقم باشد." }, { status: 400 });

  const [phoneOwner, codeOwner] = await Promise.all([
    db.user.findUnique({ where: { phone }, select: { id: true } }),
    db.doctorProfile.findUnique({ where: { medicalCode }, select: { id: true } }),
  ]);
  if (phoneOwner) return NextResponse.json({ error: "این شماره موبایل قبلاً برای حساب دیگری ثبت شده است." }, { status: 409 });
  if (codeOwner) return NextResponse.json({ error: "پزشکی با این کد نظام پزشکی قبلاً ثبت شده است." }, { status: 409 });

  // Admin-created doctor accounts are verified at creation time; the doctor signs in later with OTP.
  const doctor = await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { phone, firstName, lastName, role: "DOCTOR", status: "ACTIVE", doctorProfile: { create: { medicalCode, specialty, isVerified: true, pdgrowthCode: `DR-${randomBytes(4).toString("hex").toUpperCase()}` } } } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "DOCTOR_CREATED", entityType: "User", entityId: user.id } });
    return user;
  });
  return NextResponse.json({ ok: true, doctorId: doctor.id }, { status: 201 });
}
