import { getCurrentUser } from "@/lib/auth";
import { conversationCase } from "@/lib/case-conversation";
import { db } from "@/lib/db";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "GUARDIAN" && user.role !== "SUPPORT")) return reply({ error: "دسترسی مجاز نیست." }, 403);
  const caseId = new URL(request.url).searchParams.get("caseId") ?? undefined;
  const items = await db.callRequest.findMany({
    where: {
      patientCase: conversationCase(caseId, user),
      requesterId: user.role === "GUARDIAN" ? user.id : undefined,
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: {
      id: true, note: true, status: true, createdAt: true, updatedAt: true,
      patientCase: { select: { caseNumber: true, child: { select: { firstName: true, lastName: true } } } },
      ...(user.role === "SUPPORT" ? { requester: { select: { firstName: true, lastName: true, phone: true } } } : {}),
    },
  });
  return reply({ items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "GUARDIAN") return reply({ error: "دسترسی مجاز نیست." }, 403);
  const input = await request.json().catch(() => null);
  if (typeof input?.caseId !== "string" || !input.caseId || typeof input.note !== "string" || input.note.length > 500) {
    return reply({ error: "اطلاعات درخواست معتبر نیست." }, 400);
  }
  try {
    return await db.$transaction(async (tx) => {
      const entry = await tx.patientCase.findFirst({
        where: { ...conversationCase(input.caseId, user), status: { notIn: ["CLOSED", "ARCHIVED"] } },
        select: { id: true },
      });
      if (!entry) return reply({ error: "ثبت درخواست برای این پرونده ممکن نیست." }, 404);
      const item = await tx.callRequest.create({ data: { caseId: entry.id, requesterId: user.id, note: input.note.trim() || null }, select: { id: true } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "CALL_REQUEST_CREATED", entityType: "CallRequest", entityId: item.id } });
      return reply(item, 201);
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2002") return reply({ error: "برای این پرونده یک درخواست تماس باز دارید." }, 409);
    if (code === "P2034") return reply({ error: "پرونده هم‌زمان تغییر کرد. دوباره تلاش کنید." }, 409);
    throw error;
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "SUPPORT") return reply({ error: "دسترسی مجاز نیست." }, 403);
  const input = await request.json().catch(() => null);
  if (typeof input?.id !== "string" || (input.status !== "IN_PROGRESS" && input.status !== "DONE")) {
    return reply({ error: "وضعیت درخواست معتبر نیست." }, 400);
  }
  const status = input.status === "DONE" ? "DONE" : "IN_PROGRESS";
  return db.$transaction(async (tx) => {
    const updated = await tx.callRequest.updateMany({
      where: { id: input.id, status: status === "DONE" ? "IN_PROGRESS" : "WAITING", patientCase: conversationCase(undefined, user) },
      data: { status },
    });
    if (!updated.count) return reply({ error: "درخواست در دسترس نیست یا وضعیت آن تغییر کرده است." }, 409);
    await tx.auditLog.create({ data: {
      actorId: user.id, action: "CALL_REQUEST_STATUS_CHANGED", entityType: "CallRequest", entityId: input.id, metadata: { status },
    } });
    return reply({ ok: true });
  });
}
