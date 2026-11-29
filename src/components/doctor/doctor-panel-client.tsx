"use client";

import { useState } from "react";
import { PortalHero, PortalShell } from "@/components/portal/portal-shell";
import { CaseInbox } from "@/components/portal/case-inbox";
import { DoctorCaseDetail } from "@/components/doctor/doctor-case-detail";
import { DoctorWorkspace, type CaseItem } from "@/components/doctor/doctor-workspace";

const faNumber = new Intl.NumberFormat("fa-IR");

const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const sections = [
  { key: "home", label: "نمای کلی", icon: "⌂" }, { key: "patients", label: "بیماران معرفی‌شده", icon: "♧" },
  { key: "inbox", label: "درخواست‌های بیمار", icon: "✉" }, { key: "recent", label: "پیگیری‌های اخیر", icon: "◷" },
  { key: "account", label: "حساب مرکز درمانی", icon: "⚙" },
] as const;

export function DoctorPanelClient({ firstName, lastName, phone, profile, cases, attentionCount }: {
  firstName: string; lastName: string; phone: string; cases: CaseItem[]; attentionCount: number;
  profile: { medicalCode: string; specialty: string | null; clinicAddress: string | null; isVerified: boolean } | null;
}) {
  const [section, setSection] = useState<(typeof sections)[number]["key"]>("home");
  const [conversationId, setConversationId] = useState<string>();
  const [showMessages, setShowMessages] = useState(false);
  const [caseFilter, setCaseFilter] = useState("");
  const [referralsOnly, setReferralsOnly] = useState(false);
  const conversation = cases.find((item) => item.id === conversationId);
  const reports = cases.flatMap((item) => item.activities.map((activity) => ({ item, activity })));
  const matchingReports = reports.filter(({ item, activity }) => (!caseFilter || item.id === caseFilter) && (!referralsOnly || activity.referToDoctor));
  const recent = matchingReports.sort((a, b) => b.activity.createdAt.getTime() - a.activity.createdAt.getTime()).slice(0, 15);
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || "پزشک معالج";
  function openConversation(caseId: string) {
    setConversationId(caseId);
    setShowMessages(true);
    setSection("inbox");
  }

  return <PortalShell
    brandSubtitle="پنل پزشک" navLabel="میز کار پزشک" crumb={`پنل پزشک / ${sections.find((item) => item.key === section)?.label}`}
    user={{ name: `${firstName} ${lastName}`, roleLabel: "پزشک معالج" }}
    nav={sections.map(({ key, label, icon }) => ({
      label, icon, active: section === key, onClick: () => { setConversationId(undefined); setSection(key); },
      badge: key === "patients" ? faNumber.format(cases.length) : undefined,
    }))}
    sidecard={{ title: "توجه متمرکز، کیفیت نتیجه", text: "هر نظر پزشک بخشی از مسیر درمان کودک است.", note: "در تیم پشتیبانی اعتماد دارید" }}
  >
    {section === "home" ? <>
      <PortalHero eyebrow="میز کار پزشک" title={<>سلام دکتر {lastName}، روزتان بخیر</>} text="در یک نگاه، پرونده‌های تخصیص‌یافته و موارد نیازمند نظر شما را مرور کنید." />
      <section className="pt-card guardian-portal-card">
        <h2>خلاصهٔ کارتابل</h2>
        <div className="guardian-portal-actions doctor-home-actions">
          <button type="button" onClick={() => setSection("patients")}><strong>{faNumber.format(cases.length)}</strong> بیماران معرفی‌شده</button>
          <button type="button" onClick={() => setSection("recent")}><strong>{faNumber.format(attentionCount)}</strong> پروندهٔ نیازمند اقدام</button>
          <button type="button" onClick={() => setSection("inbox")}><strong>درخواست‌های بیمار</strong> خواندن پیام و پاسخ به بیمار</button>
        </div>
        {cases.filter((item) => item.needsAttention).map((item) => <div className="guardian-doctor" key={item.id}>
          <strong>{item.child.firstName} {item.child.lastName} · <bdi>{item.caseNumber}</bdi></strong>
          <button type="button" className="button button-secondary" onClick={() => openConversation(item.id)}>باز کردن گفتگو</button>
        </div>)}
      </section>
    </> : null}
    {section === "patients" ? <div hidden={Boolean(conversation)}>
      <DoctorWorkspace cases={cases} attentionCount={attentionCount} onOpen={(id) => { setShowMessages(false); setConversationId(id); }} />
    </div> : null}
    {(section === "patients" || section === "inbox") && conversation ? <DoctorCaseDetail key={conversation.id}
      item={conversation} showMessages={showMessages} onBack={() => setConversationId(undefined)} onToggle={() => setShowMessages(!showMessages)}
    /> : null}
    {section === "inbox" && !conversation ? <CaseInbox onOpenCase={(id) => { setShowMessages(false); setConversationId(id); }} /> : null}
    {section === "recent" ? <div className="guardian-inbox portal-inbox doctor-followups">
      <aside className="pt-card doctor-section portal-inbox-list" aria-labelledby="followup-filters">
        <h2 id="followup-filters">فیلتر گزارش‌ها</h2>
        <div className="doctor-report-filters">
          <label>پرونده
            <select value={caseFilter} onChange={(event) => setCaseFilter(event.target.value)}>
              <option value="">همهٔ پرونده‌ها</option>
              {cases.map((item) => <option key={item.id} value={item.id}>{item.child.firstName} {item.child.lastName} · {item.caseNumber}</option>)}
            </select>
          </label>
          <label className="doctor-report-check"><input type="checkbox" checked={referralsOnly} onChange={(event) => setReferralsOnly(event.target.checked)} /> فقط ارجاع‌ها به پزشک</label>
          {caseFilter || referralsOnly ? <button type="button" className="button button-secondary" onClick={() => { setCaseFilter(""); setReferralsOnly(false); }}>پاک‌کردن فیلترها</button> : null}
        </div>
      </aside>
      <section className="pt-card doctor-section portal-inbox-main" aria-labelledby="followup-title">
      <header className="doctor-section-head">
        <div><h1 id="followup-title">پیگیری‌های اخیر</h1><p>گزارش‌های پرونده‌های تخصیص‌یافته به شما</p></div>
        <span className="doctor-status" role="status">{faNumber.format(recent.length)} گزارش</span>
      </header>
      {recent.length ? <ol className="doctor-report-list">{recent.map(({ item, activity }) => <li key={activity.id} data-referral={activity.referToDoctor}>
        <header className="doctor-section-head">
          <div><h2>{item.child.firstName} {item.child.lastName}</h2><span>پرونده <bdi>{item.caseNumber}</bdi></span></div>
          {activity.referToDoctor ? <span className="doctor-status doctor-status--attention">ارجاع به پزشک</span> : <span className="doctor-status">گزارش پشتیبانی</span>}
        </header>
        <strong>{activity.outcome}</strong>
        {activity.publicSummary ? <p dir="auto">{activity.publicSummary}</p> : null}
        <footer className="doctor-report-foot">
          <span>{activity.author.firstName} {activity.author.lastName} · <time dateTime={activity.createdAt.toISOString()}>{date.format(activity.createdAt)}</time></span>
          <button type="button" className="button button-secondary" onClick={() => openConversation(item.id)}>گفتگوی پرونده</button>
        </footer>
      </li>)}</ol> : <div className="pt-empty">
        <p>{caseFilter || referralsOnly ? "گزارشی با این فیلترها پیدا نشد." : "هنوز پیگیری قابل‌نمایشی ثبت نشده است."}</p>
      </div>}
      {matchingReports.length > recent.length ? <p className="doctor-section-note">۱۵ گزارش تازه‌ترِ این فهرست نمایش داده شده‌اند.</p> : null}
      </section>
    </div> : null}
    {section === "account" ? <section className="pt-card doctor-section">
      <header className="doctor-section-head"><div><h1>حساب مرکز درمانی</h1><p>اطلاعات ثبت‌شده برای حساب پزشک</p></div></header>
      <div className="doctor-profile-summary">
        <span className="doctor-profile-avatar" aria-hidden="true">{fullName.slice(0, 1)}</span>
        <div><h2>{fullName}</h2><p>{profile?.specialty || "تخصص ثبت نشده"}</p></div>
        <span className={`doctor-status${profile?.isVerified ? " doctor-status--verified" : " doctor-status--attention"}`}>
          {profile?.isVerified ? "حساب تأیید شده" : "حساب تأیید نشده"}
        </span>
      </div>
      <div className="doctor-account-grid">
        <section><h2>اطلاعات حرفه‌ای</h2><dl>
          <div><dt>شماره نظام پزشکی</dt><dd><bdi>{profile?.medicalCode ?? "ثبت نشده"}</bdi></dd></div>
          <div><dt>تخصص</dt><dd>{profile?.specialty || "ثبت نشده"}</dd></div>
          <div><dt>آدرس مطب</dt><dd>{profile?.clinicAddress || "ثبت نشده"}</dd></div>
        </dl></section>
        <section><h2>اطلاعات تماس</h2><dl>
          <div><dt>نام پزشک</dt><dd>{fullName}</dd></div>
          <div><dt>شماره موبایل حساب</dt><dd><bdi>{phone}</bdi></dd></div>
        </dl></section>
      </div>
      <p className="doctor-section-note">برای اصلاح اطلاعات ثبت‌شده، با مدیر سامانه تماس بگیرید.</p>
    </section> : null}
  </PortalShell>;
}
