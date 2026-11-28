import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL ?? "postgresql://pdgrowth:pdgrowth_local@localhost:5433/pdgrowth?schema=public";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const people = [
  { phone: "+989120000001", firstName: "مدیر", lastName: "سامانه", role: "ADMIN" as const, password: "AdminDemo2026" },
  { phone: "+989120000002", firstName: "سارا", lastName: "محمدی", role: "SUPPORT" as const, password: "SupportDemo2026", employeeCode: "SUP-001" },
  { phone: "+989120000003", firstName: "علی", lastName: "رضایی", role: "SUPPORT" as const, password: "SupportDemo2026", employeeCode: "SUP-002" },
];

async function main() {
  for (const person of people) {
    const user = await db.user.upsert({
      where: { phone: person.phone },
      update: { firstName: person.firstName, lastName: person.lastName, role: person.role, status: "ACTIVE" },
      create: { phone: person.phone, phoneVerifiedAt: new Date(), passwordHash: passwordHash(person.password), firstName: person.firstName, lastName: person.lastName, role: person.role, status: "ACTIVE" },
    });
    if (person.role === "SUPPORT") await db.supportProfile.upsert({ where: { userId: user.id }, update: { employeeCode: person.employeeCode! }, create: { userId: user.id, employeeCode: person.employeeCode! } });
  }
  console.log("Local admin and support demo accounts are ready.");
}

main().finally(() => db.$disconnect());
