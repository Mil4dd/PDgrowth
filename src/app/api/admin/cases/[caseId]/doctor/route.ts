import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assignPrimaryDoctor, isAssignableDoctor } from "@/lib/case-doctor";
import { db } from "@/lib/db";

export async function POST(request: Request, context: RouteContext<"/api/admin/cases/[caseId]/doctor">) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  const { caseId } = await context.params;
  const body = await request.json().catch(() => null) as { doctorId?: string; canViewPreviousVisits?: unknown } | null;
  const doctorId = typeof body?.doctorId === "string" ? body.doctorId : "";
  if (!doctorId) return NextResponse.json({ error: "پزشک را انتخاب کنید." }, { status: 400 });
  if (body?.canViewPreviousVisits !== undefined && typeof body.canViewPreviousVisits !== "boolean") {
    return NextResponse.json({ error: "مقدار دسترسی به سوابق معتبر نیست." }, { status: 400 });
  }
  const canViewPreviousVisits = body?.canViewPreviousVisits === true;
  if (!(await isAssignableDoctor(doctorId))) return NextResponse.json({ error: "پزشک انتخاب‌شده فعال یا تأییدشده نیست." }, { status: 400 });

  try {
    return await db.$transaction(async (tx) => {
      const patientCase = await tx.patientCase.findUnique({ where: { id: caseId }, select: { status: true, doctors: { where: { status: "ACTIVE", isPrimary: true }, select: { id: true, doctorId: true, canViewPreviousVisits: true } } } });
      if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });
      if (patientCase.status === "ARCHIVED") return NextResponse.json({ error: "پرونده بایگانی‌شده قابل تغییر نیست." }, { status: 409 });
      const current = patientCase.doctors.find((item) => item.doctorId === doctorId);
      if (current) {
        if (body?.canViewPreviousVisits === undefined || current.canViewPreviousVisits === canViewPreviousVisits) {
          return NextResponse.json({ error: "تخصیص یا دسترسی تغییری نکرده است." }, { status: 409 });
        }
        await tx.caseDoctor.update({ where: { id: current.id }, data: { canViewPreviousVisits } });
      }
      const endedDoctorIds = current ? [] : await assignPrimaryDoctor(tx, caseId, doctorId, canViewPreviousVisits);
      await tx.auditLog.create({ data: {
        actorId: admin.id, action: current ? "CASE_DOCTOR_HISTORY_ACCESS_CHANGED" : "CASE_DOCTOR_ASSIGNED",
        entityType: "PatientCase", entityId: caseId, metadata: { doctorId, endedDoctorIds, canViewPreviousVisits },
      } });
      return NextResponse.json({ ok: true });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error.code === "P2034" || error.code === "P2002")) {
      return NextResponse.json({ error: "تخصیص پرونده هم‌زمان تغییر کرد. دوباره تلاش کنید." }, { status: 409 });
    }
    throw error;
  }
}
