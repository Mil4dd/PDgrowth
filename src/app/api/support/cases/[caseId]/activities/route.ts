import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const allowedStatuses = new Set(["ACTIVE", "WAITING_FOR_GUARDIAN", "WAITING_FOR_DOCTOR", "FOLLOW_UP", "CLOSED"]);
const allowedOutcomes = new Set(["تماس و راهنمایی انجام شد", "پاسخگو نبود", "درخواست تماس با پزشک", "نیازمند بررسی بیشتر", "پیگیری تکمیل شد"]);

function text(value: unknown, max: number) { return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : ""; }

export async function POST(request: Request, context: RouteContext<"/api/support/cases/[caseId]/activities">) {
  const support = await getCurrentUser();
  if (!support || support.role !== "SUPPORT" || support.status !== "ACTIVE") return NextResponse.json({ error: "دسترسی پشتیبان لازم است." }, { status: 403 });
  const { caseId } = await context.params;
  const assignment = await db.caseSupport.findUnique({ where: { caseId_supportId: { caseId, supportId: support.id } } });
  if (!assignment || assignment.status !== "ACTIVE") return NextResponse.json({ error: "این پرونده به شما تخصیص داده نشده است." }, { status: 403 });
  const body = await request.json().catch(() => null) as { outcome?: string; status?: string; publicSummary?: string; internalNote?: string; nextFollowUpAt?: string; referToDoctor?: boolean } | null;
  const outcome = text(body?.outcome, 120);
  const status = text(body?.status, 40);
  const publicSummary = text(body?.publicSummary, 1500) || null;
  const internalNote = text(body?.internalNote, 1500) || null;
  if (!allowedOutcomes.has(outcome) || !allowedStatuses.has(status)) return NextResponse.json({ error: "نتیجه تماس یا وضعیت پرونده معتبر نیست." }, { status: 400 });
  if (!publicSummary && !internalNote) return NextResponse.json({ error: "خلاصه قابل مشاهده یا یادداشت داخلی را وارد کنید." }, { status: 400 });
  const nextFollowUpAt = body?.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null;
  if (nextFollowUpAt && (Number.isNaN(nextFollowUpAt.getTime()) || nextFollowUpAt <= new Date())) return NextResponse.json({ error: "زمان پیگیری بعدی باید در آینده باشد." }, { status: 400 });

  await db.$transaction(async (tx) => {
    await tx.patientCase.update({ where: { id: caseId }, data: { status: status as "ACTIVE" | "WAITING_FOR_GUARDIAN" | "WAITING_FOR_DOCTOR" | "FOLLOW_UP" | "CLOSED", closedAt: status === "CLOSED" ? new Date() : null } });
    const activity = await tx.caseActivity.create({ data: { caseId, authorId: support.id, outcome, status: status as "ACTIVE" | "WAITING_FOR_GUARDIAN" | "WAITING_FOR_DOCTOR" | "FOLLOW_UP" | "CLOSED", publicSummary, internalNote, nextFollowUpAt, referToDoctor: Boolean(body?.referToDoctor) } });
    let thread = await tx.conversationThread.findFirst({ where: { caseId, subject: "پیگیری پرونده" } });
    if ((publicSummary || internalNote) && !thread) thread = await tx.conversationThread.create({ data: { caseId, subject: "پیگیری پرونده" } });
    if (thread && publicSummary) await tx.message.create({ data: { threadId: thread.id, authorId: support.id, visibility: "CASE_MEMBERS", body: publicSummary } });
    if (thread && internalNote) await tx.message.create({ data: { threadId: thread.id, authorId: support.id, visibility: "SUPPORT_INTERNAL", body: internalNote } });
    await tx.auditLog.create({ data: { actorId: support.id, action: "SUPPORT_ACTIVITY_RECORDED", entityType: "CaseActivity", entityId: activity.id, metadata: { caseId, status, referToDoctor: Boolean(body?.referToDoctor) } } });
  });
  return NextResponse.json({ ok: true });
}
