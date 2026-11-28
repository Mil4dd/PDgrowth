import { getCurrentUser } from "@/lib/auth";
import { conversationCase } from "@/lib/case-conversation";
import { db } from "@/lib/db";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "DOCTOR" && user.role !== "SUPPORT" && user.role !== "ADMIN")) {
    return Response.json({ error: "دسترسی مجاز نیست." }, { status: 403, headers });
  }
  const overview = user.role === "ADMIN";
  const incoming = { visibility: "CASE_MEMBERS", voidedAt: null, author: { role: "GUARDIAN" } } as const;
  const threads = await db.conversationThread.findMany({
    where: { messages: { some: incoming }, patientCase: overview ? {} : conversationCase(undefined, user) },
    select: {
      caseId: true,
      messages: { where: incoming, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: { createdAt: true } },
      patientCase: { select: {
        caseNumber: true, status: true,
        child: { select: { firstName: true, lastName: true } },
        _count: { select: {
          doctors: { where: { status: "ACTIVE", doctor: { status: "ACTIVE", deletedAt: null } } },
          supporters: { where: { status: "ACTIVE", support: { status: "ACTIVE", deletedAt: null } } },
        } },
      } },
    },
  });
  const ordered = threads.flatMap(({ caseId, messages, patientCase }) => {
    const last = messages[0];
    if (!last) return [];
    return [{
      caseId, caseNumber: patientCase.caseNumber, date: last.createdAt,
      label: overview ? null : `${patientCase.child.firstName} ${patientCase.child.lastName}`,
      doctorAssigned: patientCase._count.doctors > 0,
      supportAssigned: patientCase._count.supporters > 0,
      readOnly: patientCase.status === "CLOSED" || patientCase.status === "ARCHIVED",
    }];
  }).sort((a, b) => b.date.getTime() - a.date.getTime());
  const latestByCase = new Map<string, (typeof ordered)[number]>();
  for (const item of ordered) if (!latestByCase.has(item.caseId)) latestByCase.set(item.caseId, item);
  return Response.json({ items: [...latestByCase.values()], overview }, { headers });
}
