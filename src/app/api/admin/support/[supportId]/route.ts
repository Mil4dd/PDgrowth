import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ supportId: string }> }
) {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE")
    return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 403 });

  const { supportId } = await params;
  const body = (await request.json().catch(() => null)) as {
    status?: string;
  } | null;

  const newStatus = body?.status;
  if (!newStatus || !["ACTIVE", "SUSPENDED", "PENDING", "ARCHIVED"].includes(newStatus))
    return NextResponse.json({ error: "وضعیت معتبر نیست." }, { status: 400 });

  const support = await db.user.findUnique({
    where: { id: supportId, role: "SUPPORT" },
    select: { id: true },
  });

  if (!support)
    return NextResponse.json({ error: "پشتیبان یافت نشد." }, { status: 404 });

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: supportId },
      data: { status: newStatus as any },
    });
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SUPPORT_STATUS_CHANGED",
        entityType: "User",
        entityId: supportId,
        metadata: { status: newStatus },
      },
    });
  });

  return NextResponse.json({ ok: true });
}
