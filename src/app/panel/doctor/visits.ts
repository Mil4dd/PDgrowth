"use server";

import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const orderBy = [{ visitedAt: "desc" }, { createdAt: "desc" }] as const;
const select = { id: true, visitedAt: true, heightCm: true, weightKg: true, notes: true } as const;

type Visit = { id: string; visitedAt: Date; heightCm: number | null; weightKg: number | null; notes: string };
type VisitResult = { visits: Visit[]; error?: never } | { error: string; visits?: never };

export async function doctorVisits(caseId: string, form?: FormData): Promise<VisitResult> {
  const doctor = await getCurrentUser();
  if (doctor?.role !== "DOCTOR" || doctor.status !== "ACTIVE") return { error: "دسترسی به پرونده مجاز نیست." };

  return db.$transaction(async (tx) => {
    const assignment = await tx.caseDoctor.findFirst({
      where: { caseId, doctorId: doctor.id, status: "ACTIVE", patientCase: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } } },
      select: { patientCase: { select: { status: true, child: { select: { birthDate: true } } } } },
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
      await tx.doctorVisit.create({ data: { caseId, doctorId: doctor.id, visitedAt, heightCm, weightKg, notes } });
    }
    const visits = await tx.doctorVisit.findMany({ where: { caseId, doctorId: doctor.id }, orderBy: [...orderBy], select });
    return { visits };
  }, { isolationLevel: "Serializable" });
}
