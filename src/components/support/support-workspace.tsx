"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PrivacyNote } from "@/components/portal/portal-shell";
import { PersianDatePicker } from "@/components/portal/persian-date-picker";

export type QueueType = "new" | "retry" | "waiting" | "urgent" | "active" | "done";
type HistoryItem = { id: string; outcome: string; statusLabel: string; publicSummary: string | null; internalNote: string | null; createdAt: string; nextFollowUpAt: string | null };
export type QueueRow = { id: string; caseNumber: string; childName: string; initial: string; phone: string; guardianName: string; doctorName: string; hasDoctor: boolean; type: QueueType; nextAction: string; priority: string; timeLabel: string; status: string; history: HistoryItem[] };
export type TodayAction = { id: string; title: string; detail: string; sort: number };
export type RecentActivity = { id: string; title: string; outcome: string; statusLabel: string; caseNumber: string; createdAt: string };
type Counts = { new: number; retry: number; waiting: number; urgent: number; done: number };
type Filter = "all" | Exclude<QueueType, "active">;

const faNumber = new Intl.NumberFormat("fa-IR");
const filters: { key: Filter; label: string }[] = [
  { key: "all", label: "همه‌ی موارد" }, { key: "new", label: "ارجاع جدید" }, { key: "retry", label: "تماس مجدد" },
  { key: "waiting", label: "منتظر والد" }, { key: "urgent", label: "ارجاع به پزشک" }, { key: "done", label: "تکمیل‌شده" },
];
const savableStatuses = new Set(["ACTIVE", "WAITING_FOR_GUARDIAN", "WAITING_FOR_DOCTOR", "FOLLOW_UP", "CLOSED"]);
const metrics: { key: keyof Counts; label: string; icon: string }[] = [
  { key: "new", label: "ارجاع تازه", icon: "♧" }, { key: "retry", label: "تماس در انتظار / مجدد", icon: "☎" },
  { key: "waiting", label: "منتظر پاسخ والد", icon: "◷" }, { key: "urgent", label: "ارجاع به پزشک", icon: "!" }, { key: "done", label: "تکمیل‌شده امروز", icon: "✓" },
];

export type Section = "queue" | "questions" | "followups" | "activity";

export function SupportWorkspace({ rows, today, recent, counts, currentSection }: { rows: QueueRow[]; today: TodayAction[]; recent: RecentActivity[]; counts: Counts; currentSection?: Section }) {
  const section = currentSection ?? "queue";
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [activeRow, setActiveRow] = useState<QueueRow | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const router = useRouter();

  const visible = useMemo(() => {
    const text = query.trim();
    return rows.filter((row) => (filter === "all" || row.type === filter) && (!text || `${row.childName} ${row.caseNumber} ${row.doctorName} ${row.guardianName}`.includes(text)));
  }, [rows, filter, query]);

  useEffect(() => {
    if (!activeRow) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setActiveRow(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeRow]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeRow) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true); setError("");
    const response = await fetch(`/api/support/cases/${activeRow.id}/activities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, referToDoctor: data.referral === "refer" }) });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "ثبت پیگیری انجام نشد.");
    setActiveRow(null);
    setToast("نتیجه و اقدام بعدی ثبت شد.");
    router.refresh();
  }

  return <>
    {section === "queue" && <>
      <section className="pt-metrics" aria-label="خلاصه صف">
        {metrics.map((metric) => <button type="button" className="pt-metric" key={metric.key} onClick={() => setFilter(metric.key)} aria-label={`${metric.label}: ${faNumber.format(counts[metric.key])}`}><div className="pt-metric-ico" aria-hidden="true">{metric.icon}</div><div><small>{metric.label}</small><b>{faNumber.format(counts[metric.key])}</b></div></button>)}
      </section>

      <div className="pt-columns">
        <div>
          <section className="pt-card">
            <div className="pt-cardhead"><div><h2>صف پیگیری پرونده‌ها</h2><span className="pt-sub">بر اساس اولویت اقدام</span></div><button type="button" className="pt-btn primary" onClick={() => { setFilter("all"); setQuery(""); }}>نمایش همه‌ی صف</button></div>
            <div className="pt-toolbar">
              <input className="pt-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو با نام، شماره پرونده یا پزشک…" aria-label="جست‌وجو در صف" />
              <div className="pt-filters" role="group" aria-label="فیلتر صف">{filters.map((item) => <button type="button" key={item.key} className={`pt-filter${filter === item.key ? " active" : ""}`} aria-pressed={filter === item.key} onClick={() => setFilter(item.key)}>{item.label}</button>)}</div>
            </div>
            <div className="pt-tablewrap">
              <table className="pt-table">
                <thead><tr><th>بیمار / پرونده</th><th>پزشک</th><th>اقدام بعدی</th><th>آخرین زمان</th><th>اولویت</th><th><span className="sr-only">عملیات</span></th></tr></thead>
                <tbody>{visible.map((row) => <tr key={row.id}>
                  <td><div className="pt-patient"><div className="pt-patientpic">{row.initial}</div><div><b>{row.childName}</b><small>{row.caseNumber} · <bdi dir="ltr">{row.phone}</bdi></small></div></div></td>
                  <td>{row.doctorName}</td><td>{row.nextAction}</td><td>{row.timeLabel}</td>
                  <td><span className={`pt-badge ${row.type === "active" ? "done" : row.type}`}>{row.priority}</span></td>
                  <td><button type="button" className="pt-btn" onClick={() => { setError(""); setActiveRow(row); }}>رسیدگی</button></td>
                </tr>)}</tbody>
              </table>
              {!visible.length ? <p className="pt-empty">{rows.length ? "موردی با این فیلتر پیدا نشد." : "هنوز پرونده‌ای به شما تخصیص داده نشده است. پرونده‌های تخصیص‌یافته توسط ادمین اینجا ظاهر می‌شوند."}</p> : null}
            </div>
            <div className="pt-foot"><span>نمایش {faNumber.format(visible.length)} مورد از {faNumber.format(rows.length)} پرونده</span></div>
          </section>
        </div>

        <div>
          <section className="pt-card">
            <div className="pt-cardhead"><h2>اقدام‌های امروز</h2><span className="pt-sub">به ترتیب زمان</span></div>
            {today.length ? <div className="pt-schedule">{today.map((action) => <div className="pt-slot" key={action.id}><b>{action.title}</b><small>{action.detail}</small></div>)}</div> : <p className="pt-empty">برای امروز اقدام برنامه‌ریزی‌شده‌ای نیست.</p>}
          </section>
          <section className="pt-card">
            <div className="pt-cardhead"><h2>چرخه‌ی همراهی</h2></div>
            <div className="pt-sub">هر تماس باید با ثبت نتیجه و اقدام بعدی پایان یابد.</div>
            <div className="pt-steps" aria-hidden="true"><span className="on" /><span className="on" /><span className="half" /><span /></div>
            <div className="pt-sub">ثبت ارجاع ← تماس و راهنمایی ← پیگیری درخواست ← خلاصه برای پزشک</div>
          </section>
          <PrivacyNote title="دسترسی و محرمانگی">اطلاعات هویتی و تماس فقط برای تیم مجاز پشتیبانی نمایش داده می‌شود. همه‌ی تماس‌ها و تغییر وضعیت پرونده در سابقه‌ی فعالیت ثبت می‌شوند.</PrivacyNote>
        </div>
      </div>
    </>}

    {section === "questions" && <>
      <section className="pt-card">
        <div className="pt-cardhead"><div><h2>سؤال‌های منتظر پاسخ یا ارجاع</h2><span className="pt-sub">پاسخ بالینی باید طبق مسیر مصوب به پزشک ارجاع شود</span></div><span className="pt-badge question">به‌زودی</span></div>
        <p className="pt-empty">پس از فعال‌شدن گفت‌وگوی پرونده، سؤال‌های بیماران برای پاسخ یا ارجاع به پزشک در این بخش نمایش داده می‌شوند.</p>
      </section>
    </>}

    {section === "followups" && <>
      <section className="pt-card">
        <div className="pt-cardhead"><h2>اقدام‌های امروز</h2><span className="pt-sub">به ترتیب زمان</span></div>
        {today.length ? <div className="pt-schedule">{today.map((action) => <div className="pt-slot" key={action.id}><b>{action.title}</b><small>{action.detail}</small></div>)}</div> : <p className="pt-empty">برای امروز اقدام برنامه‌ریزی‌شده‌ای نیست.</p>}
      </section>
    </>}

    {section === "activity" && <>
      <section className="pt-card">
        <div className="pt-cardhead"><div><h2>گزارش فعالیت من</h2><span className="pt-sub">آخرین اقدام‌هایی که ثبت کرده‌اید</span></div></div>
        {recent.length ? <div className="pt-schedule">{recent.map((activity) => <div className="pt-slot" key={activity.id}><div><b>{activity.title}</b><br /><small>{activity.outcome} · {activity.caseNumber}</small></div><small>{activity.statusLabel}<br />{activity.createdAt}</small></div>)}</div> : <p className="pt-empty">هنوز اقدامی ثبت نکرده‌اید.</p>}
      </section>
    </>}

    {activeRow ? <div className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="pt-case-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveRow(null); }}>
      <form className="pt-dialog" key={activeRow.id} onSubmit={save}>
        <div className="pt-dialoghead"><h2 id="pt-case-title">ثبت نتیجه‌ی تماس و اقدام بعدی</h2><button type="button" className="pt-close" aria-label="بستن" onClick={() => setActiveRow(null)}>×</button></div>
        <Link className="button button-secondary" href={`/panel/conversation/${activeRow.id}`}>گفتگوی پرونده</Link>
        <div className="pt-patient-summary"><div className="pt-patientpic">{activeRow.initial}</div><div><b>{activeRow.childName}</b><small>{activeRow.caseNumber} · سرپرست: {activeRow.guardianName} · پزشک: {activeRow.doctorName}</small></div></div>
        {activeRow.history.length ? <details className="pt-history"><summary>سوابق این پرونده ({faNumber.format(activeRow.history.length)})</summary><ol>{activeRow.history.map((item) => <li key={item.id}><b>{item.outcome} · {item.statusLabel}</b>{item.publicSummary ? <p>{item.publicSummary}</p> : null}{item.internalNote ? <p className="note">یادداشت داخلی: {item.internalNote}</p> : null}<small>{item.createdAt}{item.nextFollowUpAt ? ` · پیگیری بعدی ${item.nextFollowUpAt}` : ""}</small></li>)}</ol></details> : null}
        <div className="pt-formgrid">
          <div className="pt-field"><label htmlFor="pt-outcome">نتیجه تماس</label><select id="pt-outcome" name="outcome" required defaultValue=""><option value="" disabled>انتخاب کنید</option><option>تماس و راهنمایی انجام شد</option><option>پاسخگو نبود</option><option>درخواست تماس با پزشک</option><option>نیازمند بررسی بیشتر</option><option>پیگیری تکمیل شد</option></select></div>
          <div className="pt-field"><label htmlFor="pt-status">وضعیت پرونده</label><select id="pt-status" name="status" required defaultValue={savableStatuses.has(activeRow.status) ? activeRow.status : "ACTIVE"}><option value="ACTIVE">فعال</option><option value="WAITING_FOR_GUARDIAN">منتظر پاسخ والد</option><option value="WAITING_FOR_DOCTOR">منتظر پاسخ پزشک</option><option value="FOLLOW_UP">نیازمند پیگیری</option><option value="CLOSED">تکمیل و بسته‌شده</option></select></div>
          <div className="pt-field full"><label htmlFor="pt-public">خلاصه‌ی قابل مشاهده برای والد و پزشک</label><textarea id="pt-public" name="publicSummary" placeholder="فقط خلاصه‌ی مرتبط با روند مراقبت را ثبت کنید…" /></div>
          <div className="pt-field full"><label htmlFor="pt-internal">یادداشت داخلی شرکت (برای والد و پزشک نمایش داده نمی‌شود)</label><textarea id="pt-internal" name="internalNote" placeholder="جزئیات عملیاتی لازم برای پیگیری بعدی…" /></div>
          <PersianDatePicker label="زمان پیگیری بعدی" name="nextFollowUpAt" kind="follow-up" />
          <div className="pt-field"><label htmlFor="pt-referral">ارجاع به پزشک</label><select id="pt-referral" name="referral" defaultValue="none"><option value="none">نیازی نیست</option><option value="refer" disabled={!activeRow.hasDoctor}>{activeRow.hasDoctor ? activeRow.doctorName : "پزشکی برای پرونده تعیین نشده"}</option></select></div>
        </div>
        {error ? <p className="pt-form-error" role="alert">{error}</p> : null}
        <div className="pt-dialog-actions"><button className="pt-save" type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره‌ی نتیجه و اقدام"}</button><button className="pt-cancel" type="button" onClick={() => setActiveRow(null)}>انصراف</button></div>
      </form>
    </div> : null}
    {toast ? <div className="pt-toast" role="status">{toast}</div> : null}
  </>;
}
