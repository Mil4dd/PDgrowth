import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const headers = { "Cache-Control": "private, no-store" };
const actions = ["PATIENT_CASE_APPROVED", "CASE_DOCTOR_ASSIGNED", "CASE_SUPPORTERS_CHANGED", "CASE_SUPPORT_REASSIGNED"];

function ids(value: unknown): string[] {
  if (typeof value === "string") return value ? [value] : [];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && Boolean(item)) : [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const admin = await getCurrentUser();
  if (admin?.role !== "ADMIN") return Response.json({ error: "دسترسی مدیر لازم است." }, { status: 403, headers });
  const { caseId } = await params;
  const patientCase = await db.patientCase.findUnique({ where: { id: caseId }, select: { id: true } });
  if (!patientCase) return Response.json({ error: "پرونده پیدا نشد." }, { status: 404, headers });

  const logs = await db.auditLog.findMany({
    where: { entityId: caseId, entityType: { in: ["PatientCase", "CaseSupport"] }, action: { in: actions } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, action: true, metadata: true, createdAt: true, actor: { select: { firstName: true, lastName: true } } },
  });
  const events = logs.flatMap(({ id, action, metadata, createdAt, actor }) => {
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
    const event = { id, createdAt, actor: actor ? `${actor.firstName} ${actor.lastName}` : null };
    switch (action) {
      case "PATIENT_CASE_APPROVED": {
        const initial = [
          { ...event, id: `${id}-support`, title: "تخصیص اولیهٔ پشتیبان", before: [], after: ids(metadata.supportIds) },
          { ...event, id: `${id}-doctor`, title: "تخصیص اولیهٔ پزشک", before: [], after: ids(metadata.doctorId) },
        ];
        return initial.filter((item) => item.after.length);
      }
      case "CASE_DOCTOR_ASSIGNED": {
        const before = ids(metadata.endedDoctorIds);
        return [{ ...event, title: before.length ? "تغییر پزشک پرونده" : "تخصیص پزشک پرونده", before, after: ids(metadata.doctorId) }];
      }
      case "CASE_SUPPORTERS_CHANGED":
        return [{ ...event, title: "تغییر تیم پشتیبانی", before: ids(metadata.previousSupporterIds), after: ids(metadata.newSupporterIds) }];
      case "CASE_SUPPORT_REASSIGNED":
        return [{ ...event, title: "انتقال پشتیبان", before: ids(metadata.fromSupportId), after: ids(metadata.toSupportId) }];
      default:
        return [];
    }
  });
  const userIds = [...new Set(events.flatMap(({ before, after }) => [...before, ...after]))];
  const users = userIds.length ? await db.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, firstName: true, lastName: true },
  }) : [];
  const names = new Map(users.map(({ id, firstName, lastName }) => [id, `${firstName} ${lastName}`]));
  const displayNames = (members: string[]) => members.map((id) => names.get(id) ?? "نام ثبت نشده");
  return Response.json({ events: events.map((event) => ({
    ...event, before: displayNames(event.before), after: displayNames(event.after),
  })) }, { headers });
}
