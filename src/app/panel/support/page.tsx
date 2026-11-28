import { redirect } from "next/navigation";
import { SupportWorkspace } from "@/components/support/support-workspace";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر پزشک", FOLLOW_UP: "نیازمند پیگیری", CLOSED: "بسته‌شده", PENDING_REVIEW: "در انتظار بررسی", ARCHIVED: "بایگانی" };
const formatDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const maskPhone = (phone: string) => `${phone.slice(0, 5)}•••${phone.slice(-3)}`;

export default async function SupportPanelPage() {
  const support = await getCurrentUser();
  if (!support) redirect("/login");
  if (support.role !== "SUPPORT") redirect(`/panel/${support.role.toLowerCase()}`);
  const assignments = await db.caseSupport.findMany({ where: { supportId: support.id, status: "ACTIVE" }, orderBy: { assignedAt: "desc" }, include: { patientCase: { include: { activities: { orderBy: { createdAt: "desc" }, take: 8 }, child: { include: { guardians: { where: { isPrimary: true }, include: { guardian: { include: { user: true } } } } } } } } } });
  const cases = assignments.map(({ patientCase, isPrimary }) => { const guardian = patientCase.child.guardians[0]?.guardian.user; return { id: patientCase.id, caseNumber: patientCase.caseNumber, childName: `${patientCase.child.firstName} ${patientCase.child.lastName}`, guardianName: guardian ? `${guardian.firstName} ${guardian.lastName}` : "—", guardianPhone: guardian ? maskPhone(guardian.phone) : "—", doctorName: patientCase.referringDoctorName ?? "—", status: patientCase.status, statusLabel: statusLabels[patientCase.status], isPrimary, activities: patientCase.activities.map((activity) => ({ id: activity.id, outcome: activity.outcome, statusLabel: statusLabels[activity.status], publicSummary: activity.publicSummary, internalNote: activity.internalNote, createdAt: formatDate(activity.createdAt), nextFollowUpAt: activity.nextFollowUpAt ? formatDate(activity.nextFollowUpAt) : null })) }; });
  return <SupportWorkspace supportName={`${support.firstName} ${support.lastName}`} cases={cases} />;
}
