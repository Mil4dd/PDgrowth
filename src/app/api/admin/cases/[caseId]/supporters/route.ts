import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const { caseId } = await params;
  const body = await request.json().catch(() => null) as { supporterIds?: unknown } | null;
  if (!Array.isArray(body?.supporterIds) || !body.supporterIds.every((id): id is string => typeof id === "string" && Boolean(id))) {
    return NextResponse.json({ error: "فهرست پشتیبان‌ها معتبر نیست." }, { status: 400 });
  }
  const supporterIds = [...new Set(body.supporterIds)];

  try {
    return await db.$transaction(async (tx) => {
      const patientCase = await tx.patientCase.findUnique({ where: { id: caseId }, select: { status: true } });
      if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });
      if (patientCase.status === "ARCHIVED") return NextResponse.json({ error: "پرونده بایگانی‌شده قابل تغییر نیست." }, { status: 409 });
      const validCount = await tx.user.count({ where: { id: { in: supporterIds }, role: "SUPPORT", status: "ACTIVE", deletedAt: null } });
      if (validCount !== supporterIds.length) {
        return NextResponse.json({ error: "یکی یا بیشتر از پشتیبان‌های انتخاب‌شده فعال نیستند." }, { status: 400 });
      }
      const currentSupport = await tx.caseSupport.findMany({
        where: { caseId, status: "ACTIVE" },
        select: { supportId: true, isPrimary: true },
      });
      const currentIds = new Set(currentSupport.map(({ supportId }) => supportId));
      const newIds = new Set(supporterIds);
      const toAdd = supporterIds.filter((id) => !currentIds.has(id));
      const toRemove = [...currentIds].filter((id) => !newIds.has(id));
      if (!toAdd.length && !toRemove.length) return NextResponse.json({ ok: true });

      const primaryId = currentSupport.find(({ supportId, isPrimary }) => isPrimary && newIds.has(supportId))?.supportId ?? supporterIds[0];
      const now = new Date();
      await tx.caseSupport.updateMany({
        where: { caseId, supportId: { in: toRemove }, status: "ACTIVE" },
        data: { status: "INACTIVE", isPrimary: false, endedAt: now },
      });
      for (const supportId of toAdd) {
        const assignment = { assignedById: admin.id, isPrimary: primaryId === supportId, assignedAt: now };
        await tx.caseSupport.upsert({
          where: { caseId_supportId: { caseId, supportId } },
          create: { caseId, supportId, ...assignment },
          update: { ...assignment, status: "ACTIVE", endedAt: null },
        });
      }
      if (primaryId) {
        await tx.caseSupport.updateMany({ where: { caseId, status: "ACTIVE", supportId: { not: primaryId }, isPrimary: true }, data: { isPrimary: false } });
        await tx.caseSupport.updateMany({ where: { caseId, status: "ACTIVE", supportId: primaryId, isPrimary: false }, data: { isPrimary: true } });
      }
      await tx.auditLog.create({
        data: {
          actorId: admin.id, action: "CASE_SUPPORTERS_CHANGED", entityType: "PatientCase", entityId: caseId,
          metadata: { previousSupporterIds: [...currentIds], newSupporterIds: supporterIds, removedIds: toRemove, addedIds: toAdd },
        },
      });
      return NextResponse.json({ ok: true });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error.code === "P2034" || error.code === "P2002")) {
      return NextResponse.json({ error: "تخصیص پرونده هم‌زمان تغییر کرد. دوباره تلاش کنید." }, { status: 409 });
    }
    throw error;
  }

}
