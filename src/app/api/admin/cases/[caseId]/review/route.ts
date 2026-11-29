import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assignPrimaryDoctor, isAssignableDoctor } from "@/lib/case-doctor";
import { db } from "@/lib/db";

export async function POST(request: Request, context: RouteContext<"/api/admin/cases/[caseId]/review">) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });
  const { caseId } = await context.params;
  const body = await request.json().catch(() => null) as { supportIds?: string[]; doctorId?: string | null; canViewPreviousVisits?: boolean } | null;
  const supportIds = [...new Set(body?.supportIds ?? [])];
  if (!supportIds.length) return NextResponse.json({ error: "حداقل یک پشتیبان انتخاب کنید." }, { status: 400 });
  const validSupportCount = await db.user.count({ where: { id: { in: supportIds }, role: "SUPPORT", status: "ACTIVE", supportProfile: { isNot: null } } });
  if (validSupportCount !== supportIds.length) return NextResponse.json({ error: "یکی از پشتیبان‌های انتخاب‌شده معتبر نیست." }, { status: 400 });
  const doctorId = typeof body?.doctorId === "string" && body.doctorId ? body.doctorId : null;
  if (doctorId && !(await isAssignableDoctor(doctorId))) return NextResponse.json({ error: "پزشک انتخاب‌شده فعال یا تأییدشده نیست." }, { status: 400 });
  const patientCase = await db.patientCase.findUnique({ where: { id: caseId }, select: { id: true, status: true } });
  if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });
  if (patientCase.status !== "PENDING_REVIEW") return NextResponse.json({ error: "این پرونده قبلاً بررسی شده است." }, { status: 409 });

  await db.$transaction(async (tx) => {
    await tx.patientCase.update({ where: { id: caseId }, data: { status: "ACTIVE", startedAt: new Date() } });
    for (const [index, supportId] of supportIds.entries()) await tx.caseSupport.create({ data: { caseId, supportId, assignedById: admin.id, isPrimary: index === 0 } });
    if (doctorId) await assignPrimaryDoctor(tx, caseId, doctorId, body?.canViewPreviousVisits === true);
    await tx.auditLog.create({ data: { actorId: admin.id, action: "PATIENT_CASE_APPROVED", entityType: "PatientCase", entityId: caseId, metadata: { supportIds, doctorId, canViewPreviousVisits: Boolean(doctorId) && body?.canViewPreviousVisits === true } } });
  });
  return NextResponse.json({ ok: true });
}
