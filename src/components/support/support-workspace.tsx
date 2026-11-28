"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Activity = { id: string; outcome: string; statusLabel: string; publicSummary: string | null; internalNote: string | null; createdAt: string; nextFollowUpAt: string | null };
type SupportCase = { id: string; caseNumber: string; childName: string; guardianName: string; guardianPhone: string; doctorName: string; status: string; statusLabel: string; isPrimary: boolean; activities: Activity[] };

export function SupportWorkspace({ supportName, cases }: { supportName: string; cases: SupportCase[] }) {
  const [query, setQuery] = useState("");
  const [activeCase, setActiveCase] = useState<SupportCase | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const filtered = useMemo(() => cases.filter((item) => `${item.childName} ${item.caseNumber} ${item.doctorName}`.includes(query.trim())), [cases, query]);
  const followUpCount = cases.filter((item) => item.status === "FOLLOW_UP" || item.status === "WAITING_FOR_GUARDIAN" || item.status === "WAITING_FOR_DOCTOR").length;

  async function saveActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeCase) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true); setError("");
    const response = await fetch(`/api/support/cases/${activeCase.id}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, referToDoctor: payload.referToDoctor === "on" }) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "ثبت پیگیری انجام نشد.");
    setActiveCase(null);
    router.refresh();
  }

  return <main className="support-page">
    <aside className="support-rail"><span className="support-brand">PDgrowth</span><nav><a className="active" href="#queue">صف پرونده‌ها <b>{cases.length}</b></a><a href="#followups">پیگیری‌ها <b>{followUpCount}</b></a><a href="#history">گزارش فعالیت</a></nav><div className="support-user"><span>{supportName.slice(0, 1)}</span><div><strong>{supportName}</strong><small>کارشناس پشتیبانی</small></div></div></aside>
    <section className="support-main"><header className="support-heading"><div><span>میز کار پشتیبانی</span><h1>سلام {supportName.split(" ")[0]}</h1><p>پرونده‌های تخصیص‌یافته و اقدام بعدی هر خانواده را اینجا پیگیری کنید.</p></div><div className="support-today"><strong>{followUpCount}</strong><span>پیگیری در انتظار</span></div></header>
      <section className="support-queue" id="queue"><div className="queue-toolbar"><div><h2>پرونده‌های من</h2><span>{filtered.length} پرونده</span></div><input type="search" placeholder="جست‌وجوی نام، پرونده یا پزشک" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <div className="support-case-list">{filtered.length ? filtered.map((item) => <article className="support-case-card" key={item.id}><header><div className="case-avatar">{item.childName.slice(0, 1)}</div><div><span>{item.caseNumber}{item.isPrimary ? " · مسئول اصلی" : ""}</span><h3>{item.childName}</h3></div><strong data-status={item.status}>{item.statusLabel}</strong></header><div className="case-details"><p><span>سرپرست</span>{item.guardianName}<small dir="ltr">{item.guardianPhone}</small></p><p><span>پزشک</span>{item.doctorName}</p><p><span>آخرین اقدام</span>{item.activities[0]?.outcome ?? "هنوز اقدامی ثبت نشده"}<small>{item.activities[0]?.createdAt}</small></p></div><footer><button type="button" onClick={() => { setError(""); setActiveCase(item); }}>ثبت پیگیری</button><span>{item.activities.length} اقدام ثبت‌شده</span></footer>{item.activities.length ? <details className="activity-history"><summary>مشاهده تاریخچه</summary>{item.activities.map((activity) => <div key={activity.id}><i /><p><strong>{activity.outcome}</strong><span>{activity.publicSummary ?? activity.internalNote}</span><small>{activity.createdAt}{activity.nextFollowUpAt ? ` · پیگیری بعدی ${activity.nextFollowUpAt}` : ""}</small></p></div>)}</details> : null}</article>) : <div className="support-empty"><strong>پرونده‌ای برای نمایش نیست</strong><p>پرونده‌های تخصیص‌یافته توسط ادمین اینجا ظاهر می‌شوند.</p></div>}</div>
      </section>
    </section>
    {activeCase ? <div className="support-modal" role="dialog" aria-modal="true" aria-labelledby="activity-title"><form onSubmit={saveActivity}><header><div><span>{activeCase.caseNumber}</span><h2 id="activity-title">ثبت پیگیری {activeCase.childName}</h2></div><button type="button" aria-label="بستن" onClick={() => setActiveCase(null)}>×</button></header><div className="activity-form-grid"><label>نتیجه تماس<select name="outcome" required defaultValue=""><option value="" disabled>انتخاب کنید</option><option>تماس و راهنمایی انجام شد</option><option>پاسخگو نبود</option><option>درخواست تماس با پزشک</option><option>نیازمند بررسی بیشتر</option><option>پیگیری تکمیل شد</option></select></label><label>وضعیت پرونده<select name="status" required defaultValue={activeCase.status}><option value="ACTIVE">فعال</option><option value="WAITING_FOR_GUARDIAN">منتظر پاسخ والد</option><option value="WAITING_FOR_DOCTOR">منتظر پاسخ پزشک</option><option value="FOLLOW_UP">نیازمند پیگیری</option><option value="CLOSED">تکمیل و بسته‌شده</option></select></label><label className="wide">خلاصه قابل مشاهده برای والد و پزشک<textarea name="publicSummary" placeholder="اطلاعاتی که اعضای پرونده می‌توانند ببینند…" /></label><label className="wide internal-note">یادداشت داخلی پشتیبانی<textarea name="internalNote" placeholder="این متن برای والد و پزشک نمایش داده نمی‌شود…" /><small>فقط پشتیبان‌های مجاز و ادمین به این یادداشت دسترسی دارند.</small></label><label>زمان پیگیری بعدی<input type="datetime-local" name="nextFollowUpAt" /></label><label className="doctor-referral"><input type="checkbox" name="referToDoctor" /><span>برای پزشک علامت‌گذاری شود</span></label></div>{error ? <p className="activity-error" role="alert">{error}</p> : null}<footer><button type="button" onClick={() => setActiveCase(null)}>انصراف</button><button type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره اقدام"}</button></footer></form></div> : null}
  </main>;
}
