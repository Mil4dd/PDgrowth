import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const { caseId } = await params;
  const body = await request.json().catch(() => null) as { supporterIds?: unknown } | null;
  const supporterIds = Array.isArray(body?.supporterIds) ? body.supporterIds.filter((id): id is string => typeof id === "string") : [];

  const patientCase = await db.patientCase.findUnique({ where: { id: caseId }, select: { status: true } });
  if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });

  if (patientCase.status === "ARCHIVED") return NextResponse.json({ error: "پرونده بایگانی‌شده قابل تغییر نیست." }, { status: 409 });

  // Verify all supporters exist and are active
  if (supporterIds.length > 0) {
    const supports = await db.user.findMany({
      where: { id: { in: supporterIds }, role: "SUPPORT", status: "ACTIVE" },
      select: { id: true },
    });

    if (supports.length !== supporterIds.length) {
      return NextResponse.json({ error: "یکی یا بیشتر از پشتیبان‌های انتخاب‌شده فعال نیستند." }, { status: 400 });
    }
  }

  await db.$transaction(async (tx) => {
    // Get current supporters
    const currentSupport = await tx.caseSupport.findMany({
      where: { caseId, status: "ACTIVE" },
      select: { supportId: true },
    });

    const currentSupportIds = new Set(currentSupport.map((s) => s.supportId));
    const newSupportIds = new Set(supporterIds);

    // End assignments that are not in the new list
    const toRemove = Array.from(currentSupportIds).filter((id) => !newSupportIds.has(id));
    if (toRemove.length > 0) {
      await tx.caseSupport.updateMany({
        where: { caseId, supportId: { in: toRemove }, status: "ACTIVE" },
        data: { status: "INACTIVE", endedAt: new Date() },
      });
    }

    // Add new assignments
    const toAdd = Array.from(newSupportIds).filter((id) => !currentSupportIds.has(id));
    for (const supportId of toAdd) {
      await tx.caseSupport.create({
        data: {
          caseId,
          supportId,
          assignedById: admin.id,
          isPrimary: toAdd[0] === supportId,
        },
      });
    }

    // Log the change
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "CASE_SUPPORTERS_CHANGED",
        entityType: "PatientCase",
        entityId: caseId,
        metadata: {
          previousSupporterIds: Array.from(currentSupportIds),
          newSupporterIds: supporterIds,
          removedIds: toRemove,
          addedIds: toAdd,
        },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
