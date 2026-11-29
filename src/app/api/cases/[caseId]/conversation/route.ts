import { getCurrentUser } from "@/lib/auth";
import { conversationCase } from "@/lib/case-conversation";
import { db } from "@/lib/db";

type Context = { params: Promise<{ caseId: string }> };

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return reply({ error: "ابتدا وارد شوید." }, 401);
  const { caseId } = await params;
  const result = await db.patientCase.findFirst({
    where: conversationCase(caseId, user),
    select: {
      caseNumber: true,
      threads: {
        where: { id: caseId },
        select: {
          messages: {
            where: { visibility: "CASE_MEMBERS", voidedAt: null },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 100,
            select: { id: true, authorId: true, body: true, createdAt: true, author: { select: { firstName: true, lastName: true, role: true } } },
          },
        },
      },
    },
  });
  if (!result) return reply({ error: "گفتگو در دسترس نیست." }, 404);
  const messages = result.threads[0]?.messages.reverse().map(({ authorId, ...message }) => ({ ...message, mine: authorId === user.id })) ?? [];
  return reply({ caseNumber: result.caseNumber, messages });
}

export async function POST(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return reply({ error: "ابتدا وارد شوید." }, 401);
  const input = await request.json().catch(() => null);
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (!body || body.length > 2000) return reply({ error: "پیام باید بین ۱ تا ۲۰۰۰ نویسه باشد." }, 400);
  const { caseId } = await params;
  try {
    return await db.$transaction(async (tx) => {
      const patientCase = await tx.patientCase.findFirst({
        where: conversationCase(caseId, user),
        select: { status: true },
      });
      if (!patientCase) return reply({ error: "گفتگو در دسترس نیست." }, 404);
      if (patientCase.status === "CLOSED" || patientCase.status === "ARCHIVED") {
        return reply({ error: "پرونده برای ارسال پیام بسته است." }, 409);
      }
      const thread = await tx.conversationThread.upsert({
        where: { id: caseId },
        update: {},
        create: { id: caseId, caseId, subject: "گفتگوی پرونده" },
        select: { caseId: true, status: true },
      });
      if (thread.caseId !== caseId || thread.status === "CLOSED" || thread.status === "RESOLVED") {
        return reply({ error: "گفتگو برای ارسال پیام بسته است." }, 409);
      }
      const message = await tx.message.create({
        data: { threadId: caseId, authorId: user.id, body, visibility: "CASE_MEMBERS" },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, action: "CASE_MESSAGE_CREATED", entityType: "Message", entityId: message.id },
      });
      return reply(message, 201);
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && ["P2034", "P2002"].includes(String(error.code))) {
      return reply({ error: "ارسال هم‌زمان انجام شد. دوباره تلاش کنید." }, 409);
    }
    throw error;
  }
}
