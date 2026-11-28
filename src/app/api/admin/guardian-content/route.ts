import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultGuardianContent, parseGuardianContent } from "@/lib/guardian-content";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return Response.json({ error: "دسترسی مجاز نیست." }, { status: 403, headers });
  const row = await db.guardianPortalContent.findUnique({ where: { id: "guardian" } });
  return Response.json(parseGuardianContent(row?.content) ?? defaultGuardianContent, { headers });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return Response.json({ error: "دسترسی مجاز نیست." }, { status: 403, headers });
  const content = parseGuardianContent(await request.json().catch(() => null));
  if (!content) return Response.json({ error: "متن فیلدها یا تعداد موارد معتبر نیست." }, { status: 400, headers });
  await db.$transaction([
    db.guardianPortalContent.upsert({ where: { id: "guardian" }, create: { id: "guardian", content }, update: { content } }),
    db.auditLog.create({ data: { actorId: user.id, action: "GUARDIAN_CONTENT_UPDATED", entityType: "GuardianPortalContent", entityId: "guardian" } }),
  ]);
  return Response.json({ ok: true }, { headers });
}
