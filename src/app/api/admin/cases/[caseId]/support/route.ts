import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await params;
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE")
    return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as {
    fromSupportId?: string;
    toSupportId?: string;
  } | null;

  const fromSupportId = body?.fromSupportId;
  const toSupportId = body?.toSupportId;

  if (!fromSupportId || !toSupportId)
    return NextResponse.json({ error: "شناسه‌های پشتیبان معتبر نیست." }, { status: 400 });

  if (fromSupportId === toSupportId)
    return NextResponse.json({ error: "نمی‌توانید پرونده را به همان پشتیبان منتقل کنید." }, { status: 400 });

  // Verify the case exists
  const caseExists = await db.patientCase.findUnique({
    where: { id: caseId },
    select: { id: true },
  });

  if (!caseExists)
    return NextResponse.json({ error: "پرونده یافت نشد." }, { status: 404 });

  // Verify both support members exist and are ACTIVE
  const [fromSupport, toSupport] = await Promise.all([
    db.user.findUnique({
      where: { id: fromSupportId, role: "SUPPORT", status: "ACTIVE" },
      select: { id: true },
    }),
    db.user.findUnique({
      where: { id: toSupportId, role: "SUPPORT", status: "ACTIVE" },
      select: { id: true },
    }),
  ]);

  if (!fromSupport || !toSupport)
    return NextResponse.json({ error: "یکی از پشتیبانان یافت نشد یا غیرفعال است." }, { status: 404 });

  // Update the case support assignment
  await db.$transaction(async (tx) => {
    // Find and update the existing support assignment
    const existing = await tx.caseSupport.findFirst({
      where: {
        caseId: caseId,
        supportId: fromSupportId,
        status: "ACTIVE",
      },
    });

    if (!existing) {
      throw new Error("تخصیص فعلی پشتیبان یافت نشد.");
    }

    // Deactivate the old assignment
    await tx.caseSupport.update({
      where: { id: existing.id },
      data: { status: "INACTIVE" },
    });

    // Create new assignment
    await tx.caseSupport.create({
      data: {
        caseId: caseId,
        supportId: toSupportId,
        assignedById: admin.id,
        isPrimary: existing.isPrimary,
        status: "ACTIVE",
      },
    });

    // Log the action
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "CASE_SUPPORT_REASSIGNED",
        entityType: "CaseSupport",
        entityId: caseId,
        metadata: { fromSupportId, toSupportId },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
