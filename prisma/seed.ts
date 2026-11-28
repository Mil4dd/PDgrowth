import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { encryptNationalId, hashNationalId } from "../src/lib/pii";

const connectionString = process.env.DATABASE_URL ?? "postgresql://pdgrowth:pdgrowth_local@localhost:5433/pdgrowth?schema=public";
if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname)) {
  throw new Error("Demo seed requires a local development database.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const people = [
  { phone: "+989121234567", firstName: "والد", lastName: "آزمایشی", role: "GUARDIAN" as const, password: "LocalTest2026" },
  { phone: "+989121111111", firstName: "سرپرست", lastName: "آزمایشی", role: "GUARDIAN" as const, password: "DemoPatient2026" },
  { phone: "+989120000001", firstName: "مدیر", lastName: "سامانه", role: "ADMIN" as const, password: "AdminDemo2026" },
  { phone: "+989120000002", firstName: "سارا", lastName: "محمدی", role: "SUPPORT" as const, password: "SupportDemo2026", employeeCode: "SUP-001" },
  { phone: "+989120000003", firstName: "علی", lastName: "رضایی", role: "SUPPORT" as const, password: "SupportDemo2026", employeeCode: "SUP-002" },
  // Medical code matches the doctor referred by the local demo guardian, so the admin sees it as a suggestion.
  { phone: "+989120000004", firstName: "احمد", lastName: "احمدی", role: "DOCTOR" as const, password: "DoctorDemo2026", medicalCode: "12345", specialty: "فوق تخصص غدد کودکان", pdgrowthCode: "DR-DEMO01" },
];

function demoNationalId(value: string) {
  return {
    nationalIdCiphertext: encryptNationalId(value),
    nationalIdHash: hashNationalId(value),
    nationalIdLast4: value.slice(-4),
  };
}

async function seedGuardianCase() {
  await db.$transaction(async (tx) => {
    const guardian = await tx.user.findUniqueOrThrow({ where: { phone: "+989121234567" }, include: { guardianProfile: true } });
    if (guardian.role !== "GUARDIAN") throw new Error("The demo guardian phone belongs to another role.");
    if (guardian.guardianProfile) return;
    const admin = await tx.user.findUniqueOrThrow({ where: { phone: "+989120000001" } });
    const support = await tx.user.findUniqueOrThrow({ where: { phone: "+989120000002" } });
    const doctor = await tx.user.findUniqueOrThrow({ where: { phone: "+989120000004" } });
    const profile = await tx.guardianProfile.create({
      data: { userId: guardian.id, ...demoNationalId("0000000019") },
    });
    await tx.child.create({
      data: {
        firstName: "کودک", lastName: "آزمایشی", birthDate: new Date("2017-01-01T00:00:00Z"), ...demoNationalId("0000000027"),
        guardians: { create: { guardianId: profile.id, relationship: "mother", isPrimary: true } },
        cases: { create: {
          caseNumber: "PD-DEMO-001", status: "ACTIVE", referringDoctorName: `${doctor.firstName} ${doctor.lastName}`,
          referringDoctorMedicalCode: "12345",
          doctors: { create: { doctorId: doctor.id, isPrimary: true } },
          supporters: { create: { supportId: support.id, assignedById: admin.id, isPrimary: true } },
          activities: { create: {
            authorId: support.id, outcome: "پیگیری آزمایشی", status: "ACTIVE",
            publicSummary: "پیگیری آزمایشی پرونده ثبت شد.", internalNote: "یادداشت داخلی آزمایشی پشتیبانی",
          } },
        } },
      },
    });
  });
}

async function main() {
  for (const person of people) {
    const user = await db.user.upsert({
      where: { phone: person.phone },
      update: person.role === "GUARDIAN" ? {} : { firstName: person.firstName, lastName: person.lastName, role: person.role, status: "ACTIVE" },
      create: { phone: person.phone, phoneVerifiedAt: new Date(), passwordHash: passwordHash(person.password), firstName: person.firstName, lastName: person.lastName, role: person.role, status: "ACTIVE" },
    });
    if (person.role === "SUPPORT") await db.supportProfile.upsert({ where: { userId: user.id }, update: { employeeCode: person.employeeCode! }, create: { userId: user.id, employeeCode: person.employeeCode! } });
    if (person.role === "DOCTOR") await db.doctorProfile.upsert({ where: { userId: user.id }, update: { medicalCode: person.medicalCode!, specialty: person.specialty, isVerified: true }, create: { userId: user.id, medicalCode: person.medicalCode!, specialty: person.specialty, pdgrowthCode: person.pdgrowthCode!, isVerified: true } });
  }
  await seedGuardianCase();
  console.log("Local admin, support, doctor and guardian demo accounts are ready.");
}

main().finally(() => db.$disconnect());
