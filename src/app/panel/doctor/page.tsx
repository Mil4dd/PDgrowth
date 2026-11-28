import { redirect } from "next/navigation";
import { SetPasswordForm } from "@/components/auth/set-password-form";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر نظر شما", FOLLOW_UP: "در حال پیگیری", CLOSED: "بسته‌شده", PENDING_REVIEW: "در انتظار بررسی", ARCHIVED: "بایگانی" };
const formatDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const faNumber = (value: number) => new Intl.NumberFormat("fa-IR").format(value);

function childAge(birthDate: Date) {
  const now = new Date();
  let months = (now.getFullYear() - birthDate.getFullYear()) * 12 + now.getMonth() - birthDate.getMonth();
  if (now.getDate() < birthDate.getDate()) months -= 1;
  if (months < 0) return "—";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (!years) return `${faNumber(rest)} ماه`;
  return rest ? `${faNumber(years)} سال و ${faNumber(rest)} ماه` : `${faNumber(years)} سال`;
}

export default async function DoctorPanelPage() {
  const doctor = await getCurrentUser();
  if (!doctor) redirect("/login");
  if (doctor.role !== "DOCTOR") redirect(`/panel/${doctor.role.toLowerCase()}`);
  if (doctor.status !== "ACTIVE") redirect("/login");

  // Access rule: only cases with an ACTIVE CaseDoctor link to this doctor.
  // Internal support notes are never selected, so they cannot leak into this page.
  const assignments = await db.caseDoctor.findMany({
    where: { doctorId: doctor.id, status: "ACTIVE", patientCase: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } } },
    orderBy: { assignedAt: "desc" },
    select: {
      patientCase: {
        select: {
          id: true, caseNumber: true, status: true, startedAt: true,
          child: { select: { firstName: true, lastName: true, birthDate: true, gender: true, guardians: { where: { isPrimary: true }, select: { relationship: true, guardian: { select: { user: { select: { firstName: true, lastName: true } } } } } } } },
          supporters: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, select: { isPrimary: true, support: { select: { firstName: true, lastName: true } } } },
          activities: {
            where: { OR: [{ publicSummary: { not: null } }, { referToDoctor: true }] },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, outcome: true, status: true, publicSummary: true, referToDoctor: true, createdAt: true, author: { select: { firstName: true, lastName: true } } },
          },
        },
      },
    },
  });

  const cases = assignments.map(({ patientCase: item }) => {
    const guardian = item.child.guardians[0];
    const needsAttention = item.status === "WAITING_FOR_DOCTOR" || Boolean(item.activities[0]?.referToDoctor);
    return { ...item, guardian, needsAttention };
  }).sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention));
  const attentionCount = cases.filter((item) => item.needsAttention).length;
  const doctorName = `${doctor.firstName} ${doctor.lastName}`;

  return <main className="support-page doctor-page">
    <aside className="support-rail doctor-rail"><span className="support-brand">PDgrowth</span><nav><a className="active" href="#patients">بیماران من <b>{cases.length}</b></a><a href="#patients">نیازمند نظر شما <b>{attentionCount}</b></a></nav><div className="support-user"><span>{doctor.firstName.slice(0, 1)}</span><div><strong>دکتر {doctorName}</strong><small>پزشک معالج</small></div></div></aside>
    <section className="support-main">
      <header className="support-heading"><div><span>پنل پزشک</span><h1>سلام دکتر {doctor.lastName}</h1><p>وضعیت بیماران شما و گزارش‌های تیم پشتیبانی در این صفحه است.</p></div><div className="support-today"><strong>{faNumber(attentionCount)}</strong><span>نیازمند نظر شما</span></div></header>
      {!doctor.passwordHash ? <div className="doctor-password"><SetPasswordForm /></div> : null}
      <section className="support-queue" id="patients">
        <div className="queue-toolbar"><div><h2>بیماران من</h2><span>{faNumber(cases.length)} پرونده</span></div></div>
        <div className="support-case-list">{cases.length ? cases.map((item) => <article className="support-case-card doctor-case-card" key={item.id} data-attention={item.needsAttention || undefined}>
          <header><div className="case-avatar">{item.child.firstName.slice(0, 1)}</div><div><span>{item.caseNumber}</span><h3>{item.child.firstName} {item.child.lastName}</h3></div><strong data-status={item.status}>{statusLabels[item.status] ?? item.status}</strong></header>
          {item.needsAttention ? <p className="doctor-flag">تیم پشتیبانی این پرونده را برای بررسی شما علامت‌گذاری کرده است.</p> : null}
          <div className="case-details">
            <p><span>سن و جنسیت</span>{childAge(item.child.birthDate)}<small>{item.child.gender === "male" ? "پسر" : item.child.gender === "female" ? "دختر" : "—"}</small></p>
            <p><span>سرپرست</span>{item.guardian ? `${item.guardian.guardian.user.firstName} ${item.guardian.guardian.user.lastName}` : "—"}<small>{item.guardian?.relationship}</small></p>
            <p><span>پشتیبان</span>{item.supporters.map((row) => `${row.support.firstName} ${row.support.lastName}`).join("، ") || "—"}<small>{item.startedAt ? `شروع پیگیری ${formatDate(item.startedAt)}` : null}</small></p>
          </div>
          {item.activities.length ? <details className="activity-history" open={item.needsAttention}><summary>گزارش‌های پشتیبانی ({faNumber(item.activities.length)})</summary>{item.activities.map((activity) => <div key={activity.id} data-referral={activity.referToDoctor || undefined}><i /><p><strong>{activity.outcome}{activity.referToDoctor ? " · ارجاع به پزشک" : ""}</strong>{activity.publicSummary ? <span>{activity.publicSummary}</span> : null}<small>{activity.author.firstName} {activity.author.lastName} · {formatDate(activity.createdAt)} · {statusLabels[activity.status] ?? activity.status}</small></p></div>)}</details> : <p className="doctor-empty-history">هنوز گزارشی از تیم پشتیبانی ثبت نشده است.</p>}
        </article>) : <div className="support-empty"><strong>هنوز بیماری به شما تخصیص داده نشده است</strong><p>پس از اتصال پرونده توسط ادمین، بیماران شما اینجا نمایش داده می‌شوند.</p></div>}</div>
      </section>
    </section>
  </main>;
}
