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
  if (newStatus !== "ACTIVE" && newStatus !== "SUSPENDED" && newStatus !== "PENDING" && newStatus !== "ARCHIVED")
    return NextResponse.json({ error: "وضعیت معتبر نیست." }, { status: 400 });

  try {
    return await db.$transaction(async (tx) => {
      const support = await tx.user.findUnique({
        where: { id: supportId, role: "SUPPORT", deletedAt: null },
        select: { phone: true },
      });
      if (!support) return NextResponse.json({ error: "پشتیبان یافت نشد." }, { status: 404 });
      await tx.user.update({ where: { id: supportId }, data: { status: newStatus } });
      if (newStatus !== "ACTIVE") {
        const now = new Date();
        await tx.session.updateMany({ where: { userId: supportId, revokedAt: null }, data: { revokedAt: now } });
        await tx.otpChallenge.updateMany({ where: { phone: support.phone, consumedAt: null }, data: { consumedAt: now } });
      }
      await tx.auditLog.create({
        data: {
          actorId: admin.id, action: "SUPPORT_STATUS_CHANGED", entityType: "User",
          entityId: supportId, metadata: { status: newStatus },
        },
      });
      return NextResponse.json({ ok: true });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
      return NextResponse.json({ error: "وضعیت حساب هم‌زمان تغییر کرد. دوباره تلاش کنید." }, { status: 409 });
    }
    throw error;
  }
}
