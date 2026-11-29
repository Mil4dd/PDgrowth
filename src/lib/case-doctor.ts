import type { Prisma } from "../../generated/prisma/client";
import { db } from "@/lib/db";

type Tx = Prisma.TransactionClient;

/** A doctor can be linked to a case only if the account is active and verified by an admin. */
export async function isAssignableDoctor(doctorId: string) {
  const count = await db.user.count({ where: { id: doctorId, role: "DOCTOR", status: "ACTIVE", deletedAt: null, doctorProfile: { is: { isVerified: true } } } });
  return count === 1;
}

/**
 * Makes `doctorId` the single active primary doctor of the case.
 * Previous assignments are kept as INACTIVE history rows instead of being deleted.
 * Returns the ids of doctors whose assignment was ended.
 */
export async function assignPrimaryDoctor(tx: Tx, caseId: string, doctorId: string, canViewPreviousVisits = false) {
  const previous = await tx.caseDoctor.findMany({ where: { caseId, status: "ACTIVE", doctorId: { not: doctorId } }, select: { doctorId: true } });
  const now = new Date();
  await tx.caseDoctor.updateMany({ where: { caseId, status: "ACTIVE", doctorId: { not: doctorId } }, data: { status: "INACTIVE", isPrimary: false, endedAt: now } });
  await tx.caseDoctor.upsert({
    where: { caseId_doctorId: { caseId, doctorId } },
    update: { status: "ACTIVE", isPrimary: true, assignedAt: now, endedAt: null, canViewPreviousVisits },
    create: { caseId, doctorId, isPrimary: true, canViewPreviousVisits },
  });
  return previous.map((item) => item.doctorId);
}

export function toLatinDigits(value: string) {
  return value.replace(/[۰-۹]/g, (char) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(char))).replace(/[٠-٩]/g, (char) => String("٠١٢٣٤٥٦٧٨٩".indexOf(char)));
}
