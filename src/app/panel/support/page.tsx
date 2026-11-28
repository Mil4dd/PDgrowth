import { redirect } from "next/navigation";
import { PortalHero, PortalShell } from "@/components/portal/portal-shell";
import { SupportWorkspace, type QueueRow, type QueueType, type RecentActivity, type TodayAction } from "@/components/support/support-workspace";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const faNumber = new Intl.NumberFormat("fa-IR");
const timeFormat = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const maskPhone = (phone: string) => `${phone.slice(0, 5)}•••${phone.slice(-3)}`;
const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر پزشک", FOLLOW_UP: "نیازمند پیگیری", CLOSED: "بسته‌شده" };

const typeMeta: Record<QueueType, { priority: string; nextAction: string; rank: number }> = {
  urgent: { priority: "اولویت بالا", nextAction: "پیگیری پاسخ پزشک", rank: 0 },
  new: { priority: "ارجاع جدید", nextAction: "تماس اولیه", rank: 1 },
  retry: { priority: "تماس مجدد", nextAction: "تلاش مجدد برای تماس", rank: 2 },
  waiting: { priority: "منتظر والد", nextAction: "پیگیری پاسخ والد", rank: 3 },
  active: { priority: "در جریان", nextAction: "پیگیری دوره‌ای", rank: 4 },
  done: { priority: "تکمیل شد", nextAction: "—", rank: 5 },
};

function relativeTime(value: Date, now: Date) {
  const minutes = Math.max(0, Math.round((now.getTime() - value.getTime()) / 60000));
  if (minutes < 1) return "لحظاتی پیش";
  if (minutes < 60) return `${faNumber.format(minutes)} دقیقه پیش`;
  if (value.toDateString() === now.toDateString()) return `امروز · ${timeFormat.format(value)}`;
  return dateFormat.format(value);
}

export default async function SupportPanelPage() {
  const support = await getCurrentUser();
  if (!support) redirect("/login");
  if (support.role !== "SUPPORT") redirect(`/panel/${support.role.toLowerCase()}`);
  if (support.status !== "ACTIVE") redirect("/login");

  const now = new Date();
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);

  // Access rule: only cases with an ACTIVE CaseSupport link to this support member.
  const [assignments, completedToday, recent] = await Promise.all([
    db.caseSupport.findMany({
      where: { supportId: support.id, status: "ACTIVE", patientCase: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } } },
      select: {
        assignedAt: true, isPrimary: true,
        patientCase: {
          select: {
            id: true, caseNumber: true, status: true, referringDoctorName: true,
            child: { select: { firstName: true, lastName: true, guardians: { where: { isPrimary: true }, select: { guardian: { select: { user: { select: { firstName: true, lastName: true, phone: true } } } } } } } },
            doctors: { where: { status: "ACTIVE", isPrimary: true }, select: { doctor: { select: { firstName: true, lastName: true } } } },
            activities: { orderBy: { createdAt: "desc" }, take: 10, select: { id: true, outcome: true, status: true, publicSummary: true, internalNote: true, nextFollowUpAt: true, referToDoctor: true, createdAt: true } },
          },
        },
      },
    }),
    db.caseActivity.count({ where: { authorId: support.id, createdAt: { gte: startOfDay }, OR: [{ status: "CLOSED" }, { outcome: "پیگیری تکمیل شد" }] } }),
    db.caseActivity.findMany({ where: { authorId: support.id }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, outcome: true, status: true, createdAt: true, patientCase: { select: { caseNumber: true, child: { select: { firstName: true, lastName: true } } } } } }),
  ]);

  const keyed = assignments.map(({ patientCase: item, assignedAt }) => {
    const last = item.activities[0];
    const type: QueueType = !last ? "new"
      : item.status === "CLOSED" ? "done"
      : last.referToDoctor || last.status === "WAITING_FOR_DOCTOR" ? "urgent"
      : last.outcome === "پاسخگو نبود" || last.status === "FOLLOW_UP" ? "retry"
      : last.status === "WAITING_FOR_GUARDIAN" ? "waiting"
      : "active";
    const guardian = item.child.guardians[0]?.guardian.user;
    const doctor = item.doctors[0]?.doctor;
    const childName = `${item.child.firstName} ${item.child.lastName}`;
    const doctorName = doctor ? `دکتر ${doctor.firstName} ${doctor.lastName}` : item.referringDoctorName ?? "—";
    const when = last?.createdAt ?? assignedAt;
    const row: QueueRow = {
      id: item.id, caseNumber: item.caseNumber, childName, initial: item.child.firstName.slice(0, 1),
      phone: guardian ? maskPhone(guardian.phone) : "—", guardianName: guardian ? `${guardian.firstName} ${guardian.lastName}` : "—",
      doctorName, hasDoctor: Boolean(doctor), type, nextAction: typeMeta[type].nextAction, priority: typeMeta[type].priority,
      timeLabel: relativeTime(when, now), status: item.status,
      history: item.activities.map((activity) => ({ id: activity.id, outcome: activity.outcome, statusLabel: statusLabels[activity.status] ?? activity.status, publicSummary: activity.publicSummary, internalNote: activity.internalNote, createdAt: dateTimeFormat.format(activity.createdAt), nextFollowUpAt: activity.nextFollowUpAt ? dateTimeFormat.format(activity.nextFollowUpAt) : null })),
    };
    return { row, rank: typeMeta[type].rank, sortTime: when.getTime() };
  }).sort((a, b) => a.rank - b.rank || b.sortTime - a.sortTime);
  const queueRows: QueueRow[] = keyed.map((item) => item.row);

  const today: TodayAction[] = assignments.flatMap(({ patientCase: item }) => {
    if (item.status === "CLOSED") return [];
    const last = item.activities[0];
    const name = `${item.child.firstName} ${item.child.lastName}`;
    if (!last) return [{ id: item.id, title: `تماس اولیه با ${name}`, detail: "اکنون · ارجاع تازه", sort: 0 }];
    if (last.nextFollowUpAt && last.nextFollowUpAt <= endOfDay) {
      const overdue = last.nextFollowUpAt < startOfDay;
      return [{ id: item.id, title: `پیگیری ${name}`, detail: `${overdue ? `عقب‌افتاده از ${dateFormat.format(last.nextFollowUpAt)}` : timeFormat.format(last.nextFollowUpAt)} · پرونده ${item.caseNumber}`, sort: last.nextFollowUpAt.getTime() }];
    }
    return [];
  }).sort((a, b) => a.sort - b.sort).slice(0, 6);

  const recentActivities: RecentActivity[] = recent.map((activity) => ({ id: activity.id, title: `${activity.patientCase.child.firstName} ${activity.patientCase.child.lastName}`, outcome: activity.outcome, statusLabel: statusLabels[activity.status] ?? activity.status, caseNumber: activity.patientCase.caseNumber, createdAt: relativeTime(activity.createdAt, now) }));

  const counts = { new: 0, retry: 0, waiting: 0, urgent: 0 };
  for (const row of queueRows) if (row.type in counts) counts[row.type as keyof typeof counts] += 1;

  return <PortalShell
    brandSubtitle="مرکز پشتیبانی بیمار" navLabel="میز کار تیم پشتیبانی" crumb="Patient Support / میز کار شرکت"
    user={{ name: `${support.firstName} ${support.lastName}`, roleLabel: "کارشناس Patient Support" }}
    nav={[
      { href: "#top", label: "نمای کلی صف", icon: "⌂", active: true },
      { href: "#queue", label: "ارجاع‌های جدید", icon: "♧", badge: faNumber.format(counts.new) },
      { href: "#questions", label: "سؤال‌های بیماران", icon: "؟", soon: true },
      { href: "#followups", label: "پیگیری تماس‌ها", icon: "◷", badge: faNumber.format(today.length) },
      { href: "#activity", label: "گزارش فعالیت", icon: "▤" },
    ]}
    sidecard={{ title: "همراهی انسانی، پیگیری منظم", text: "هر پرونده یک خانواده است که منتظر شنیده‌شدن است.", note: "راهنمای تماس و ثبت اقدام" }}
  >
    <PortalHero eyebrow="میز کار تیم پشتیبانی" title={<>سلام {support.firstName}، همراهی امروز از اینجا شروع می‌شود 🌱</>} text="ارجاع‌های تازه، تماس‌های در انتظار و پیگیری‌ها را اولویت‌بندی کنید؛ هر پیگیری به خانواده کمک می‌کند مسیر را با اطمینان بیشتری ادامه دهد.">
      <div className="pt-call-line"><span className="pt-live" /> وضعیت صف به‌روز است <span>·</span><span>یک روز کاری منظم و همراهانه</span></div>
    </PortalHero>
    <SupportWorkspace rows={queueRows} today={today} recent={recentActivities} counts={{ ...counts, done: completedToday }} />
  </PortalShell>;
}
