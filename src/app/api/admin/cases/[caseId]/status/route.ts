import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

type CaseStatus = "PENDING_REVIEW" | "ACTIVE" | "WAITING_FOR_GUARDIAN" | "WAITING_FOR_DOCTOR" | "FOLLOW_UP" | "CLOSED" | "ARCHIVED";

const validStatuses = new Set(["PENDING_REVIEW", "ACTIVE", "WAITING_FOR_GUARDIAN", "WAITING_FOR_DOCTOR", "FOLLOW_UP", "CLOSED", "ARCHIVED"]);

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const { caseId } = await params;
  const body = await request.json().catch(() => null) as { status?: string } | null;
  const status = typeof body?.status === "string" ? body.status : "";

  if (!validStatuses.has(status)) return NextResponse.json({ error: "وضعیت پرونده معتبر نیست." }, { status: 400 });

  const patientCase = await db.patientCase.findUnique({ where: { id: caseId }, select: { status: true, closedAt: true } });
  if (!patientCase) return NextResponse.json({ error: "پرونده پیدا نشد." }, { status: 404 });

  if (patientCase.status === "ARCHIVED" && status !== "ARCHIVED") {
    return NextResponse.json({ error: "پرونده بایگانی‌شده تنها می‌تواند بایگانی بماند." }, { status: 409 });
  }

  await db.$transaction(async (tx) => {
    await tx.patientCase.update({
      where: { id: caseId },
      data: {
        status: status as CaseStatus,
        closedAt: status === "CLOSED" && !patientCase.closedAt ? new Date() : patientCase.closedAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "CASE_STATUS_CHANGED",
        entityType: "PatientCase",
        entityId: caseId,
        metadata: { previousStatus: patientCase.status, newStatus: status },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
