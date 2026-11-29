"use server";

import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "../../../../generated/prisma/client";

const orderBy = [{ visitedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }] as const;
const values = { visitedAt: true, heightCm: true, weightKg: true, notes: true } as const;
const current = { id: true, revision: true, ...values } as const;
const select = {
  ...current,
  doctorId: true,
  doctor: { select: { firstName: true, lastName: true } },
  versions: {
    orderBy: { revision: "desc" },
    select: { ...values, revision: true, reason: true, createdAt: true, editor: { select: { firstName: true, lastName: true } } },
  },
} as const;

type Visit = Omit<Prisma.DoctorVisitGetPayload<{ select: typeof select }>, "doctorId"> & { editable: boolean };
type VisitResult = { visits: Visit[]; error?: never } | { error: string; visits?: never };

export async function doctorVisits(caseId: string, form?: FormData): Promise<VisitResult> {
  const doctor = await getCurrentUser();
  if (doctor?.role !== "DOCTOR" || doctor.status !== "ACTIVE") return { error: "دسترسی به پرونده مجاز نیست." };

  const staleMessage = "این ویزیت هم‌زمان تغییر کرده است. پرونده را دوباره باز کنید و آخرین نسخه را بررسی کنید.";
  return db.$transaction<VisitResult>(async (tx) => {
    const assignment = await tx.caseDoctor.findFirst({
      where: { caseId, doctorId: doctor.id, status: "ACTIVE", patientCase: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } } },
      select: { canViewPreviousVisits: true, patientCase: { select: { status: true, child: { select: { birthDate: true } } } } },
    });
    if (!assignment) return { error: "دسترسی به پرونده مجاز نیست." };
    if (form) {
      if (assignment.patientCase.status === "CLOSED") return { error: "پرونده بسته شده است." };
      const rawDate = String(form.get("date") ?? "");
      const visitedAt = new Date(rawDate);
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(new Date());
      const birthDate = assignment.patientCase.child.birthDate.toISOString().slice(0, 10);
      const notes = String(form.get("notes") ?? "").trim();
      const height = String(form.get("height") ?? "").trim();
      const weight = String(form.get("weight") ?? "").trim();
      const heightCm = height ? Number(height) : null;
      const weightKg = weight ? Number(weight) : null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || !Number.isFinite(visitedAt.getTime())
        || visitedAt.toISOString().slice(0, 10) !== rawDate || rawDate > today || rawDate < birthDate
        || notes.length > 3000 || (!notes && heightCm === null && weightKg === null)
        || (heightCm !== null && !(heightCm > 0 && heightCm <= 300))
        || (weightKg !== null && !(weightKg > 0 && weightKg <= 500))) {
        return { error: "تاریخ و دست‌کم یکی از اندازه‌گیری‌ها یا یادداشت ویزیت را بررسی کنید." };
      }
      const visitId = form.get("visitId");
      const data = { visitedAt, heightCm, weightKg, notes };
      if (visitId === null) {
        await tx.doctorVisit.create({ data: { caseId, doctorId: doctor.id, ...data } });
      } else {
        const revision = form.get("revision");
        const reason = form.get("reason");
        if (typeof visitId !== "string" || typeof revision !== "string" || !/^\d+$/.test(revision) || !Number.isSafeInteger(Number(revision))) {
          return { error: "شناسه یا نسخهٔ ویزیت معتبر نیست." };
        }
        if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 500) {
          return { error: "دلیل اصلاح ویزیت را در حداکثر ۵۰۰ نویسه وارد کنید." };
        }
        const previous = await tx.doctorVisit.findFirst({ where: { id: visitId, caseId, doctorId: doctor.id }, select: current });
        if (!previous) return { error: "ویزیت پیدا نشد یا دسترسی به آن مجاز نیست." };
        if (previous.revision !== Number(revision)) return { error: staleMessage };
        if (previous.visitedAt.getTime() === visitedAt.getTime() && previous.heightCm === heightCm && previous.weightKg === weightKg && previous.notes === notes) {
          return { error: "برای ثبت اصلاح، دست‌کم یکی از اطلاعات ویزیت را تغییر دهید." };
        }
        await tx.doctorVisit.update({
          where: { id: previous.id, revision: previous.revision },
          data: {
            ...data,
            revision: { increment: 1 },
            versions: { create: {
              editorId: doctor.id, revision: previous.revision, reason: reason.trim(),
              visitedAt: previous.visitedAt, heightCm: previous.heightCm, weightKg: previous.weightKg, notes: previous.notes,
            } },
          },
        });
      }
    }
    const visits = await tx.doctorVisit.findMany({
      where: { caseId, doctorId: assignment.canViewPreviousVisits ? undefined : doctor.id },
      orderBy: [...orderBy],
      select: { ...select, versions: { ...select.versions, where: { editorId: doctor.id } } },
    });
    return { visits: visits.map(({ doctorId, ...visit }) => ({ ...visit, editable: doctorId === doctor.id })) };
  }, { isolationLevel: "Serializable" }).catch((error: unknown) => {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2034" || code === "P2025") return { error: staleMessage };
    throw error;
  });
}
