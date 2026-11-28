import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assignPrimaryDoctor, isAssignableDoctor } from "@/lib/case-doctor";
import { db } from "@/lib/db";

export async function POST(request: Request, context: RouteContext<"/api/admin/cases/[caseId]/doctor">) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  const { caseId } = await context.params;
  const body = await request.json().catch(() => null) as { doctorId?: string } | null;
  const doctorId = typeof body?.doctorId === "string" ? body.doctorId : "";
  if (!doctorId) return NextResponse.json({ error: "پزشک را انتخاب کنید." }, { status: 400 });
  if (!(await isAssignableDoctor(doctorId))) return NextResponse.json({ error: "پزشک انتخاب‌شده فعال یا تأییدشده نیست." }, { status: 400 });

  const patientCase = await db.patientCase.findUnique({ where: { id: caseId }, select: { status: true, doctors: { where: { status: "ACTIVE", isPrimary: true }, select: { doctorId: true } } } });
  if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });
  if (patientCase.status === "ARCHIVED") return NextResponse.json({ error: "پرونده بایگانی‌شده قابل تغییر نیست." }, { status: 409 });
  if (patientCase.doctors.some((item) => item.doctorId === doctorId)) return NextResponse.json({ error: "این پزشک هم‌اکنون پزشک پرونده است." }, { status: 409 });

  await db.$transaction(async (tx) => {
    const endedDoctorIds = await assignPrimaryDoctor(tx, caseId, doctorId);
    await tx.auditLog.create({ data: { actorId: admin.id, action: "CASE_DOCTOR_ASSIGNED", entityType: "PatientCase", entityId: caseId, metadata: { doctorId, endedDoctorIds } } });
  });
  return NextResponse.json({ ok: true });
}
