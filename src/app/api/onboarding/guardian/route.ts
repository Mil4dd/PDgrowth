import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { encryptNationalId, hashNationalId, isValidIranianNationalId, normalizeDigits } from "@/lib/pii";

type OnboardingBody = {
  guardianFirstName?: string; guardianLastName?: string; guardianNationalId?: string; relationship?: string;
  childFirstName?: string; childLastName?: string; childNationalId?: string; birthDate?: string; gender?: string;
  doctorName?: string; doctorMedicalCode?: string;
};

function cleanText(value: unknown, max = 80) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}
const digits = (value: unknown) => typeof value === "string" ? normalizeDigits(value) : "";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "GUARDIAN") return NextResponse.json({ error: "دسترسی به این بخش مجاز نیست." }, { status: 401 });
  const body = await request.json().catch(() => null) as OnboardingBody | null;
  if (!body) return NextResponse.json({ error: "اطلاعات فرم قابل خواندن نیست." }, { status: 400 });

  const guardianFirstName = cleanText(body.guardianFirstName, 50);
  const guardianLastName = cleanText(body.guardianLastName, 70);
  const guardianNationalId = digits(body.guardianNationalId);
  const relationship = cleanText(body.relationship, 30);
  const childFirstName = cleanText(body.childFirstName, 50);
  const childLastName = cleanText(body.childLastName, 70);
  const childNationalId = digits(body.childNationalId);
  const doctorName = cleanText(body.doctorName, 120);
  const doctorMedicalCode = digits(body.doctorMedicalCode).slice(0, 20) || null;
  const gender = ["female", "male", "unspecified"].includes(body.gender ?? "") ? body.gender : null;
  const birthDate = new Date(`${body.birthDate ?? ""}T00:00:00.000Z`);

  if (!guardianFirstName || !guardianLastName || !relationship || !childFirstName || !childLastName || !doctorName) return NextResponse.json({ error: "همه فیلدهای ضروری را کامل کنید." }, { status: 400 });
  if (!isValidIranianNationalId(guardianNationalId)) return NextResponse.json({ error: "کد ملی سرپرست معتبر نیست." }, { status: 400 });
  if (!isValidIranianNationalId(childNationalId)) return NextResponse.json({ error: "کد ملی کودک معتبر نیست." }, { status: 400 });
  if (guardianNationalId === childNationalId) return NextResponse.json({ error: "کد ملی کودک و سرپرست نمی‌تواند یکسان باشد." }, { status: 400 });
  if (Number.isNaN(birthDate.getTime()) || birthDate >= new Date() || birthDate < new Date("2000-01-01")) return NextResponse.json({ error: "تاریخ تولد کودک معتبر نیست." }, { status: 400 });

  const guardianHash = hashNationalId(guardianNationalId);
  const childHash = hashNationalId(childNationalId);
  const existingProfile = await db.guardianProfile.findUnique({ where: { userId: user.id } });
  if (existingProfile && existingProfile.nationalIdHash !== guardianHash) return NextResponse.json({ error: "کد ملی سرپرست با پرونده قبلی این حساب مطابقت ندارد." }, { status: 409 });
  const duplicateChild = await db.child.findUnique({ where: { nationalIdHash: childHash }, select: { id: true } });
  if (duplicateChild) return NextResponse.json({ error: "برای این کودک قبلاً پرونده‌ای ثبت شده است." }, { status: 409 });

  const guardianCiphertext = encryptNationalId(guardianNationalId);
  const childCiphertext = encryptNationalId(childNationalId);
  const caseNumber = `PD-${new Date().getFullYear()}-${randomInt(100000, 1000000)}`;

  try {
    const caseId = await db.$transaction(async (tx) => {
      const guardian = existingProfile ?? await tx.guardianProfile.create({ data: { userId: user.id, nationalIdCiphertext: guardianCiphertext, nationalIdHash: guardianHash, nationalIdLast4: guardianNationalId.slice(-4) } });
      const child = await tx.child.create({ data: { firstName: childFirstName, lastName: childLastName, nationalIdCiphertext: childCiphertext, nationalIdHash: childHash, nationalIdLast4: childNationalId.slice(-4), birthDate, gender } });
      const patientCase = await tx.patientCase.create({ data: { caseNumber, childId: child.id, referringDoctorName: doctorName, referringDoctorMedicalCode: doctorMedicalCode } });
      await tx.guardianChild.create({ data: { guardianId: guardian.id, childId: child.id, relationship, isPrimary: true } });
      await tx.user.update({ where: { id: user.id }, data: { firstName: guardianFirstName, lastName: guardianLastName } });
      await tx.consent.createMany({ data: ["TERMS", "PRIVACY", "MEDICAL_DATA_PROCESSING"].map((type) => ({ userId: user.id, type: type as "TERMS" | "PRIVACY" | "MEDICAL_DATA_PROCESSING", version: "2026-11" })), skipDuplicates: true });
      await tx.auditLog.create({ data: { actorId: user.id, action: "PATIENT_CASE_CREATED", entityType: "PatientCase", entityId: patientCase.id, metadata: { caseNumber } } });
      return patientCase.id;
    });
    return NextResponse.json({ ok: true, caseNumber, caseId });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "اطلاعات پرونده با یک ثبت قبلی تداخل دارد. اطلاعات را بررسی و دوباره تلاش کنید." }, { status: 409 });
    }
    throw error;
  }
}
