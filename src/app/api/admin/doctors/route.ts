import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseDoctorDetails } from "@/lib/doctor-details";

export async function POST(request: Request) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  const parsed = parseDoctorDetails(await request.json().catch(() => null));
  if (!parsed.data) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { phone, firstName, lastName, medicalCode, specialty, clinicAddress } = parsed.data;

  const [phoneOwner, codeOwner] = await Promise.all([
    db.user.findUnique({ where: { phone }, select: { id: true } }),
    db.doctorProfile.findUnique({ where: { medicalCode }, select: { id: true } }),
  ]);
  if (phoneOwner) return NextResponse.json({ error: "این شماره موبایل قبلاً برای حساب دیگری ثبت شده است." }, { status: 409 });
  if (codeOwner) return NextResponse.json({ error: "پزشکی با این کد نظام پزشکی قبلاً ثبت شده است." }, { status: 409 });

  // Admin-created doctor accounts are verified at creation time; the doctor signs in later with OTP.
  const doctor = await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { phone, firstName, lastName, role: "DOCTOR", status: "ACTIVE", doctorProfile: { create: { medicalCode, specialty, clinicAddress, isVerified: true, pdgrowthCode: `DR-${randomBytes(4).toString("hex").toUpperCase()}` } } } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: "DOCTOR_CREATED", entityType: "User", entityId: user.id } });
    return user;
  });
  return NextResponse.json({ ok: true, doctorId: doctor.id }, { status: 201 });
}
