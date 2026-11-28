"use client";

import { useMemo, useState } from "react";
import { PrivacyNote } from "@/components/portal/portal-shell";

export type Section = "patients" | "about";

export type CaseItem = {
  id: string;
  caseNumber: string;
  status: string;
  startedAt: Date | null;
  child: { firstName: string; lastName: string; birthDate: Date; gender: string | null };
  guardian?: { relationship: string; guardian: { user: { firstName: string; lastName: string } } };
  supporters: { isPrimary: boolean; support: { firstName: string; lastName: string } }[];
  activities: { id: string; outcome: string; status: string; publicSummary: string | null; referToDoctor: boolean; createdAt: Date; author: { firstName: string; lastName: string } }[];
  needsAttention: boolean;
};

const faNumberFormatter = new Intl.NumberFormat("fa-IR");
const faNumber = (value: number) => faNumberFormatter.format(value);
const formatDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر نظر شما", FOLLOW_UP: "در حال پیگیری", CLOSED: "بسته‌شده", PENDING_REVIEW: "در انتظار بررسی", ARCHIVED: "بایگانی" };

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

export function DoctorWorkspace({ cases, attentionCount, currentSection }: { cases: CaseItem[]; attentionCount: number; currentSection?: Section }) {
  const section = currentSection ?? "patients";
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return cases;
    return cases.filter((item) => `${item.child.firstName} ${item.child.lastName} ${item.caseNumber}`.toLowerCase().includes(text));
  }, [cases, query]);

  const needsAttentionCases = visible.filter((item) => item.needsAttention);
  const normalCases = visible.filter((item) => !item.needsAttention);

  if (section === "about") {
    return <section className="pt-card">
      <div className="pt-cardhead"><h2>درباره پزشک</h2></div>
      <p className="pt-empty">معلومات پزشک و آمار کارکردی اینجا نمایش داده می‌شود.</p>
    </section>;
  }

  return <div className="pt-columns">
    <div>
      <section className="pt-card">
        <div className="pt-cardhead"><div><h2>بیماران من</h2><span className="pt-sub">{faNumber(visible.length)} پرونده</span></div></div>
        <div className="pt-toolbar">
          <input className="pt-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو با نام، شماره پرونده…" aria-label="جست‌وجو در بیماران" />
        </div>
        {visible.length ? <div style={{ display: "grid", gap: "10px" }}>
          {needsAttentionCases.length > 0 && <div style={{ fontSize: "11px", color: "#718685", fontWeight: 600 }}>نیازمند نظر شما ({faNumber(needsAttentionCases.length)})</div>}
          {needsAttentionCases.map((item) => <article style={{ padding: "12px", border: "1px solid #ffebe6", borderRadius: "12px", background: "#fff3ef" }} key={item.id}>
            <div style={{ marginBottom: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <div style={{ width: "28px", height: "28px", display: "grid", placeItems: "center", borderRadius: "9px", background: "#f5e9d6", fontWeight: 700 }}>{item.child.firstName.slice(0, 1)}</div>
                <div><b style={{ display: "block", fontSize: "10px", color: "#344f52" }}>{item.caseNumber}</b><b style={{ display: "block", fontSize: "11px" }}>{item.child.firstName} {item.child.lastName}</b></div>
              </div>
            </div>
            <p style={{ fontSize: "9px", color: "#b65e4a", marginBottom: "8px" }}>تیم پشتیبانی این پرونده را برای بررسی شما علامت‌گذاری کرده است.</p>
            {item.activities.length ? <details style={{ fontSize: "9px" }}><summary style={{ color: "#288579", fontWeight: 700, cursor: "pointer" }}>گزارش‌های پشتیبانی ({faNumber(item.activities.length)}) </summary><div style={{ marginTop: "8px", display: "grid", gap: "6px" }}>{item.activities.slice(0, 3).map((activity) => <div key={activity.id}><b style={{ fontSize: "9px", display: "block", marginBottom: "2px" }}>{activity.outcome}{activity.referToDoctor ? " · ارجاع به پزشک" : ""}</b>{activity.publicSummary ? <p style={{ fontSize: "9px", color: "#4d6662", margin: "2px 0" }}>{activity.publicSummary}</p> : null}<small style={{ color: "#718685", fontSize: "8px" }}>{activity.author.firstName} {activity.author.lastName} · {formatDate(activity.createdAt)}</small></div>)}</div></details> : null}
          </article>)}
          {normalCases.map((item) => <article style={{ padding: "10px", border: "1px solid #e5eeea", borderRadius: "12px", background: "#fff" }} key={item.id}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
              <div style={{ width: "28px", height: "28px", display: "grid", placeItems: "center", borderRadius: "9px", background: "#f5e9d6", fontWeight: 700 }}>{item.child.firstName.slice(0, 1)}</div>
              <div><b style={{ display: "block", fontSize: "10px", color: "#344f52" }}>{item.caseNumber}</b><b style={{ display: "block", fontSize: "11px" }}>{item.child.firstName} {item.child.lastName}</b></div>
              <span style={{ marginLeft: "auto", padding: "2px 6px", borderRadius: "10px", background: "#e7f6eb", color: "#398158", fontSize: "9px", fontWeight: 500 }}>{statusLabels[item.status] ?? item.status}</span>
            </div>
            <div style={{ fontSize: "9px", color: "#718685", display: "grid", gap: "2px" }}>
              <div><span style={{ fontWeight: 600 }}>سن و جنسیت</span>: {childAge(item.child.birthDate)} {item.child.gender === "male" ? "پسر" : item.child.gender === "female" ? "دختر" : "—"}</div>
              <div><span style={{ fontWeight: 600 }}>سرپرست</span>: {item.guardian ? `${item.guardian.guardian.user.firstName} ${item.guardian.guardian.user.lastName}` : "—"}</div>
            </div>
          </article>)}
        </div> : <p className="pt-empty">{cases.length ? "موردی با این فیلتر پیدا نشد." : "هنوز بیماری به شما تخصیص داده نشده است."}</p>}
        <div className="pt-foot"><span>نمایش {faNumber(visible.length)} مورد از {faNumber(cases.length)} پرونده</span></div>
      </section>
    </div>

    <div>
      <section className="pt-card">
        <div className="pt-cardhead"><h2>آمار</h2></div>
        <div style={{ display: "grid", gap: "10px", fontSize: "10px" }}>
          <div style={{ padding: "10px", borderRadius: "10px", background: "#ffebe6" }}>
            <div style={{ color: "#b65e4a", fontWeight: 700 }}>{faNumber(attentionCount)}</div>
            <small style={{ color: "#718685" }}>نیازمند نظر شما</small>
          </div>
          <div style={{ padding: "10px", borderRadius: "10px", background: "#e7f6eb" }}>
            <div style={{ color: "#398158", fontWeight: 700 }}>{faNumber(cases.length)}</div>
            <small style={{ color: "#718685" }}>کل پرونده‌ها</small>
          </div>
        </div>
        <PrivacyNote title="دسترسی و محرمانگی">فقط پرونده‌های متصل به شما نمایش داده می‌شود. تیم پشتیبانی برای کمک، گزارش‌های پیگیری را در هر پرونده ثبت می‌کند.</PrivacyNote>
      </section>
    </div>
  </div>;
}
