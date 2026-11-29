import { redirect } from "next/navigation";
import Link from "next/link";
import { PortalShell, SharedPortalBanner } from "@/components/portal/portal-shell";
import { CaseMessages } from "@/components/portal/case-messages";
import { CallRequests } from "@/components/portal/call-requests";
import { GuardianOnboardingForm } from "@/components/onboarding/guardian-onboarding-form";
import { SetPasswordForm } from "@/components/auth/set-password-form";
import { getCurrentUser, hasPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultGuardianContent, parseGuardianContent } from "@/lib/guardian-content";
import type { CaseStatus } from "../../../../generated/prisma/client";

const statusLabels: Record<CaseStatus, string> = {
  PENDING_REVIEW: "در انتظار بررسی",
  ACTIVE: "فعال",
  WAITING_FOR_GUARDIAN: "در انتظار پاسخ سرپرست",
  WAITING_FOR_DOCTOR: "در انتظار پاسخ پزشک",
  FOLLOW_UP: "در حال پیگیری",
  CLOSED: "بسته‌شده",
  ARCHIVED: "بایگانی‌شده",
};
const dateFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" });

const tabs = [
  { key: "home", label: "خانه", icon: "⌂", href: "/panel/guardian" },
  { key: "faq", label: "پرسش‌های پرتکرار", icon: "؟", href: "/panel/guardian?section=faq" },
  { key: "contact", label: "درخواست‌ها و پیام", icon: "✎", href: "/panel/guardian?section=contact" },
  { key: "cases", label: "روند حمایت من", icon: "▤", href: "/panel/guardian?section=cases" },
  { key: "profile", label: "اطلاعات من و پزشک", icon: "♙", href: "/panel/guardian?section=profile" },
] as const;
function patientLink(href: string, childId: string) {
  return `${href}${href.includes("?") ? "&" : "?"}child=${encodeURIComponent(childId)}`;
}

export default async function GuardianPanelPage({ searchParams }: {
  searchParams: Promise<{ section?: string | string[]; case?: string | string[]; child?: string | string[]; intent?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "GUARDIAN") redirect(`/panel/${user.role.toLowerCase()}`);
  if (user.status !== "ACTIVE") redirect("/login");
  const guardian = await db.guardianProfile.findUnique({
    where: { userId: user.id },
    select: { children: { select: { child: { select: {
      id: true,
      firstName: true,
      lastName: true,
      nationalIdLast4: true,
      cases: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true, caseNumber: true, status: true, referringDoctorName: true, createdAt: true,
          doctors: { where: { status: "ACTIVE", doctor: { status: "ACTIVE", deletedAt: null } }, orderBy: { isPrimary: "desc" }, take: 1,
            select: { doctor: { select: { firstName: true, lastName: true, doctorProfile: { select: { specialty: true, clinicAddress: true } } } } } },
          _count: { select: { activities: { where: { outcome: "تماس و راهنمایی انجام شد" } } } },
          activities: {
            where: { publicSummary: { not: null } },
            orderBy: { createdAt: "desc" },
            take: 20,
            select: { id: true, publicSummary: true, createdAt: true },
          },
        },
      },
    } } } } },
  });
  if (!guardian?.children.length) return <main className="guardian-page"><GuardianOnboardingForm /></main>;
  const params = await searchParams;
  if (params.section === "register-child") return <main className="guardian-page"><GuardianOnboardingForm addingChild /></main>;
  const allCases = guardian.children.flatMap(({ child }) => child.cases.map((entry) => ({ child, entry })))
    .sort((a, b) => b.entry.createdAt.getTime() - a.entry.createdAt.getTime());
  const requestedCase = allCases.find(({ entry }) => entry.id === params.case);
  const welcomeChild = requestedCase?.child ?? guardian.children.find(({ child }) => child.id === params.child)?.child
    ?? allCases[0]?.child ?? guardian.children[0].child;
  const cases = allCases.filter(({ child }) => child.id === welcomeChild.id);
  const welcomeCase = requestedCase ?? cases[0];
  const patientName = `${welcomeChild.firstName} ${welcomeChild.lastName}`;
  const welcomeDoctor = welcomeCase?.entry.doctors[0]?.doctor;
  const doctorLabel = welcomeDoctor ? `${welcomeDoctor.firstName} ${welcomeDoctor.lastName}` : "هنوز تعیین نشده";
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || "سرپرست";
  const activeTab = tabs.find((tab) => tab.key === params.section) ?? tabs[0];
  const patientTabs = tabs.map((tab) => ({ ...tab, href: patientLink(tab.href, welcomeChild.id), active: activeTab.key === tab.key }));
  const contactHref = patientTabs[2].href;
  const conversation = welcomeCase;
  const callMode = params.intent === "call";
  const selectedCaseQuery = conversation ? `&case=${encodeURIComponent(conversation.entry.id)}` : "";
  const stored = await db.guardianPortalContent.findUnique({ where: { id: "guardian" } });
  const content = parseGuardianContent(stored?.content) ?? defaultGuardianContent;
  const latestRequest = activeTab.key === "home" && cases.length ? await db.message.findFirst({
    where: { authorId: user.id, visibility: "CASE_MEMBERS", voidedAt: null, thread: { caseId: { in: cases.map(({ entry }) => entry.id) } } },
    orderBy: { createdAt: "desc" },
    select: { body: true, createdAt: true, thread: { select: { caseId: true } } },
  }) : null;

  return <PortalShell brandSubtitle={`پنل ${patientName}`} navLabel="پنل بیمار" crumb={`پنل ${patientName} / ${activeTab.label}`}
    user={{ name: patientName, roleLabel: "بیمار" }}
    nav={patientTabs}
    sidecard={{ title: "همراه مسیر درمان", text: "برای پرسش دربارهٔ پرونده، از گفتگوی همان پرونده با تیم درمان و پشتیبانی در ارتباط باشید." }}>
    {guardian.children.length > 1 ? <nav className="pt-card patient-switch" aria-label="انتخاب کودک">
      {guardian.children.map(({ child }) => <Link key={child.id} className="button button-secondary"
        href={patientLink(activeTab.href, child.id)} aria-current={child.id === welcomeChild.id ? "page" : undefined}>{child.firstName} {child.lastName}</Link>)}
    </nav> : null}
    {activeTab.key === "home" ? <>
    <section className="pt-welcome guardian-portal-hero">
      <div className="pt-welcome-copy">
        <h1>سلام {welcomeChild.firstName}</h1>
        <p className="guardian-home-doctor">پزشک معالج: <strong>{doctorLabel}</strong></p>
        <p>وضعیت پروندهٔ کودک، پیگیری‌های پشتیبانی و گفتگو با تیم درمان را یکجا ببینید.</p>
        <Link className="button button-primary" href={patientTabs[3].href}>مشاهده روند حمایت</Link>
      </div>
      <SharedPortalBanner />
    </section>

    <section className="pt-card guardian-portal-card" id="guardian-help">
      <h2>چطور می‌توانیم کمک کنیم؟</h2>
      <div className="guardian-portal-actions">
        <Link href={contactHref}><strong>ثبت سؤال</strong><span>با اعضای تیم پرونده گفتگو کنید.</span></Link>
        <Link href={`${contactHref}&intent=call`}><strong>درخواست تماس</strong><span>برای تماس پشتیبان درخواست ثبت کنید و وضعیت آن را ببینید.</span></Link>
        <Link href={patientTabs[3].href}><strong>پیگیری پرونده</strong><span>وضعیت پرونده و آخرین پیگیری‌های عمومی تیم را ببینید.</span></Link>
        <Link href={patientTabs[1].href}><strong>پرسش‌های پرتکرار</strong><span>راهنمای عمومی را بخوانید.</span></Link>
      </div>
    </section>
    <section className="pt-card guardian-portal-card guardian-warning">
      <h2>احتیاط و علائم هشدار</h2>
      <p>در صورت مشاهده‌ی موارد زیر، منتظر پاسخ پیام سامانه نمانید:</p>
      <ul>{content.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
      <p>{content.warningNote}</p>
    </section>
    <section className="pt-card guardian-portal-card">
      <h2>آخرین پیام</h2>
      {latestRequest ? <div className="guardian-last-request">
        <time dateTime={latestRequest.createdAt.toISOString()}>{dateFormat.format(latestRequest.createdAt)}</time>
        <p dir="auto">{latestRequest.body}</p>
      </div> : <div><strong>هنوز پیامی ثبت نشده</strong><p>برای شروع، گفتگو را باز کنید.</p></div>}
      <Link className="button button-secondary" href={latestRequest ? `${contactHref}&case=${encodeURIComponent(latestRequest.thread.caseId)}` : contactHref}>
        {latestRequest ? "مشاهده گفتگو" : "ثبت سؤال"}
      </Link>
    </section>

    {!await hasPassword(user.id) ? <SetPasswordForm /> : null}
    </> : null}

    {activeTab.key === "contact" ? <div className="guardian-inbox portal-inbox">
      <section className="pt-card guardian-portal-card portal-inbox-list">
      <h1>درخواست‌ها و پیام</h1>
      <nav className="portal-inbox-switch" aria-label="نوع ارتباط">
        <Link href={`${contactHref}${selectedCaseQuery}`} aria-current={!callMode ? "page" : undefined}>گفتگو</Link>
        <Link href={`${contactHref}${selectedCaseQuery}&intent=call`} aria-current={callMode ? "page" : undefined}>درخواست تماس</Link>
      </nav>
      <nav className="guardian-inbox-cases" aria-label="انتخاب پرونده برای گفتگو">
        {cases.map(({ child, entry }) => <Link key={entry.id} href={`${contactHref}&case=${encodeURIComponent(entry.id)}${callMode ? "&intent=call" : ""}`}
          aria-current={entry.id === conversation?.entry.id ? "page" : undefined}>
          <strong>{child.firstName} {child.lastName}</strong><small><bdi>{entry.caseNumber}</bdi></small>
        </Link>)}
      </nav>
      </section>
      <section className="pt-card guardian-portal-card guardian-inbox-thread portal-inbox-main">
      {conversation ? <>
        <h2>{callMode ? "درخواست تماس برای" : "گفتگوی"} {conversation.child.firstName} {conversation.child.lastName}</h2>
        {callMode ? <CallRequests key={conversation.entry.id} caseId={conversation.entry.id}
          readOnly={conversation.entry.status === "CLOSED" || conversation.entry.status === "ARCHIVED"} />
        : <CaseMessages key={`${conversation.entry.id}-${params.intent ?? ""}`} caseId={conversation.entry.id}
          initialMessage={params.intent === "doctor" ? "درخواست اصلاح اطلاعات پزشک: " : undefined}
          readOnly={conversation.entry.status === "CLOSED" || conversation.entry.status === "ARCHIVED"} />}
      </> : <p>برای گفتگو باید پرونده‌ای ثبت شده باشد.</p>}
      </section>
    </div> : null}

    {activeTab.key === "cases" ? <div id="guardian-cases" className="guardian-portal-cases">
      <h2>روند حمایت {welcomeChild.firstName}</h2>
    {cases.map(({ child, entry: patientCase }) => (
      <article className="pt-card guardian-portal-card" key={patientCase.id}>
        <h3>{child.firstName} {child.lastName}</h3>
        <div className="guardian-portal-details">
          <div><span>شماره پرونده</span><strong><bdi>{patientCase.caseNumber}</bdi></strong></div>
          <div><span>پزشک معرفی‌شده</span><strong>{patientCase.referringDoctorName || "ثبت نشده"}</strong></div>
          <div><span>وضعیت پرونده</span><strong>{statusLabels[patientCase.status]}</strong></div>
        </div>
        <ol className="guardian-progress">{content.progress.map((step, index) => {
          const completed = index === 0 ? Boolean(patientCase.referringDoctorName) : index === 1 && patientCase._count.activities > 0;
          return <li key={index}><span data-complete={completed} aria-label={completed ? "انجام شد" : "در انتظار"}>{completed ? "✓" : new Intl.NumberFormat("fa-IR").format(index + 1)}</span><div><strong>{step.title}</strong><p>{step.text}</p></div></li>;
        })}</ol>
        <Link className="button button-secondary" href={`${contactHref}&case=${encodeURIComponent(patientCase.id)}`}>گفتگوی پرونده</Link>
        <h4>پیگیری‌های پشتیبانی</h4>
        {patientCase.activities.length ? <ul className="case-message-list">
          {patientCase.activities.map((activity) => <li key={activity.id}>
            <time dateTime={activity.createdAt.toISOString()}>{dateFormat.format(activity.createdAt)}</time>
            <p>{activity.publicSummary}</p>
          </li>)}
        </ul> : <p>هنوز خلاصه‌ای برای شما ثبت نشده است.</p>}
      </article>
    ))}
      {!cases.length ? <p>هنوز پرونده‌ای ثبت نشده است.</p> : null}
    </div> : null}
    {activeTab.key === "faq" ? <section className="pt-card guardian-portal-card guardian-portal-faq" id="guardian-faq">
      <h2>پرسش‌های پرتکرار</h2>
      {content.faq.map((faq, index) => <details key={index}><summary>{faq.title}</summary><p>{faq.text}</p></details>)}
      <p>{content.faqNote}</p>
    </section> : null}
    {activeTab.key === "profile" ? <section className="pt-card guardian-portal-card">
      <h1>اطلاعات {welcomeChild.firstName} و پزشک</h1>
      <div className="guardian-portal-details">
        <div><span>نام بیمار</span><strong>{patientName}</strong></div>
        <div><span>کد ملی کودک</span><strong><bdi>••••••{welcomeChild.nationalIdLast4}</bdi></strong></div>
        <div><span>سرپرست پرونده</span><strong>{name}</strong></div>
        <div><span>شماره تماس سرپرست</span><strong><bdi>{user.phone}</bdi></strong></div>
      </div>
      <h2>پزشک معالج</h2>
      {cases.map(({ child, entry }) => {
        const doctor = entry.doctors[0]?.doctor;
        return <article className="guardian-doctor" key={entry.id}><div><small>{child.firstName} {child.lastName}</small>
          <h3>{doctor ? `${doctor.firstName} ${doctor.lastName}` : entry.referringDoctorName || "پزشک ثبت نشده است"}</h3>
          {doctor?.doctorProfile?.specialty ? <p>{doctor.doctorProfile.specialty}</p> : null}
          {doctor?.doctorProfile?.clinicAddress ? <p>آدرس مطب {doctor.doctorProfile.clinicAddress}</p> : null}
          {!doctor && entry.referringDoctorName ? <p>پزشک معرفی‌شده؛ در انتظار تخصیص</p> : null}
        </div><Link className="button button-secondary" href={`${contactHref}&case=${encodeURIComponent(entry.id)}&intent=doctor`}>درخواست اصلاح</Link></article>;
      })}
      <Link className="button button-secondary" href="/panel/guardian?section=register-child">ثبت پروندهٔ کودک دیگر</Link>
    </section> : null}
    <footer className="guardian-portal-footer">{content.footer}</footer>
  </PortalShell>;
}
