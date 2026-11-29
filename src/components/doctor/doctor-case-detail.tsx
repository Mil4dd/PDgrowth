"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doctorVisits } from "@/app/panel/doctor/visits";
import { CaseMessages } from "@/components/portal/case-messages";
import { LoadingSkeleton } from "@/components/portal/loading-skeleton";
import { PersianDatePicker } from "@/components/portal/persian-date-picker";
import { caseStatusLabels, type CaseItem } from "./doctor-workspace";

type Visit = NonNullable<Awaited<ReturnType<typeof doctorVisits>>["visits"]>[number];
const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "UTC" });
const timestamp = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const number = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
const change = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

function measurement(value: number | null, unit: string, earlier?: number | null) {
  if (value === null) return "ثبت نشده";
  return <>{number.format(value)} {unit}{earlier == null ? null : <small> ({change.format(value - earlier)} نسبت به ویزیت قبلی)</small>}</>;
}

function VisitFields({ visit }: { visit?: Visit }) {
  return <>
    {visit ? <>
      <input type="hidden" name="visitId" value={visit.id} />
      <input type="hidden" name="revision" value={visit.revision} />
    </> : null}
    <PersianDatePicker label="تاریخ ویزیت" name="date" kind="visit" required initialDate={visit?.visitedAt.toISOString().slice(0, 10)} />
    <div className="doctor-visit-measurements">
      <label>قد (سانتی‌متر)<input name="height" type="number" min=".01" max="300" step=".01" defaultValue={visit?.heightCm ?? ""} /></label>
      <label>وزن (کیلوگرم)<input name="weight" type="number" min=".01" max="500" step=".01" defaultValue={visit?.weightKg ?? ""} /></label>
    </div>
    <label>یادداشت ویزیت<textarea name="notes" rows={3} maxLength={3000} defaultValue={visit?.notes} /></label>
    {visit ? <label>دلیل اصلاح<textarea name="reason" rows={2} maxLength={500} required /></label> : null}
  </>;
}

function VisitVersions({ visit }: { visit: Visit }) {
  if (!visit.versions.length) return null;
  const value = (amount: number | null) => amount === null ? "ثبت نشده" : number.format(amount);
  return <details className="pt-history visit-versions">
    <summary>تاریخچهٔ اصلاحات ({number.format(visit.versions.length)})</summary>
    {visit.versions.map((version, index) => {
      const next = index ? visit.versions[index - 1] : visit;
      const changes = [
        { field: "تاریخ ویزیت", before: date.format(version.visitedAt), after: date.format(next.visitedAt) },
        { field: "قد (سانتی‌متر)", before: value(version.heightCm), after: value(next.heightCm) },
        { field: "وزن (کیلوگرم)", before: value(version.weightKg), after: value(next.weightKg) },
        { field: "یادداشت ویزیت", before: version.notes || "ثبت نشده", after: next.notes || "ثبت نشده" },
      ].filter(({ before, after }) => before !== after);
      return <article key={version.revision}>
        <header className="doctor-section-head">
          <strong>{version.editor.firstName} {version.editor.lastName}</strong>
          <time dateTime={version.createdAt.toISOString()}>{timestamp.format(version.createdAt)}</time>
        </header>
        <p><strong>دلیل اصلاح</strong> · {version.reason}</p>
        {changes.map(({ field, before, after }) => <div className="visit-version-change" key={field}>
          <strong>{field}</strong>
          <dl>
            <div><dt>قبل</dt><dd dir="auto">{before}</dd></div>
            <div><dt>بعد</dt><dd dir="auto">{after}</dd></div>
          </dl>
        </div>)}
      </article>;
    })}
  </details>;
}

export function DoctorCaseDetail({ item, showMessages, onBack, onToggle }: {
  item: CaseItem; showMessages: boolean; onBack: () => void; onToggle: () => void;
}) {
  const [visits, setVisits] = useState<Visit[]>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formVersion, setFormVersion] = useState(0);
  const [editing, setEditing] = useState<string>();
  const [notice, setNotice] = useState("");
  const [page, setPage] = useState(0);
  const readOnly = item.status === "CLOSED" || item.status === "ARCHIVED";
  const guardian = item.guardian?.guardian.user;
  const lastReport = item.activities[0];

  useEffect(() => {
    let active = true;
    void doctorVisits(item.id).then((result) => {
      if (active) { setVisits(result.visits); setError(result.error ?? ""); }
    }).catch(() => { if (active) setError("دریافت ویزیت‌ها انجام نشد."); });
    return () => { active = false; };
  }, [item.id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const isEdit = form.has("visitId");
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await doctorVisits(item.id, form);
      if (result.visits) {
        setVisits(result.visits);
        if (isEdit) setEditing(undefined);
        else setFormVersion((version) => version + 1);
        setNotice(isEdit ? "اصلاح ویزیت و نسخهٔ قبلی ذخیره شد." : "ویزیت ثبت شد.");
        setPage(0);
      } else {
        setError(result.error ?? "ثبت ویزیت انجام نشد.");
      }
    } catch {
      setError("ثبت ویزیت انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="doctor-case-view">
    <header className="pt-card doctor-section doctor-case-header">
      <div className="doctor-section-head">
        <div><h1>{item.child.firstName} {item.child.lastName}</h1><p>پرونده <bdi>{item.caseNumber}</bdi></p></div>
        <button type="button" className="button button-secondary" onClick={onBack}>بازگشت به فهرست</button>
      </div>
      <div className="doctor-pager" aria-label="نمای پرونده">
        <button type="button" className="button button-secondary" aria-pressed={!showMessages} onClick={showMessages ? onToggle : undefined}>ویزیت‌ها</button>
        <button type="button" className="button button-secondary" aria-pressed={showMessages} onClick={!showMessages ? onToggle : undefined}>گفتگوی پرونده</button>
      </div>
    </header>
    <div className="guardian-inbox portal-inbox">
      <aside className="pt-card doctor-section doctor-case-summary">
        <h2>خلاصهٔ پرونده</h2>
        <dl>
          <div><dt>وضعیت</dt><dd>{caseStatusLabels[item.status]}</dd></div>
          <div><dt>تاریخ تولد</dt><dd>{date.format(item.child.birthDate)}</dd></div>
          <div><dt>جنسیت</dt><dd>{item.child.gender === "male" ? "پسر" : item.child.gender === "female" ? "دختر" : "ثبت نشده"}</dd></div>
          <div><dt>سرپرست</dt><dd>{guardian ? `${guardian.firstName} ${guardian.lastName}` : "ثبت نشده"}</dd></div>
          <div><dt>آخرین ویزیت</dt><dd>{visits ? visits[0] ? date.format(visits[0].visitedAt) : "ثبت نشده" : error ? "در دسترس نیست" : "در حال دریافت"}</dd></div>
        </dl>
        {lastReport ? <div className="doctor-latest-report">
          <h2>آخرین گزارش پشتیبانی</h2><strong>{lastReport.outcome}</strong>
          {lastReport.publicSummary ? <p dir="auto">{lastReport.publicSummary}</p> : null}
        </div> : null}
      </aside>
      <section className="pt-card doctor-section portal-inbox-main">
        {showMessages ? <>
          <h2>گفتگوی پرونده</h2>
          <CaseMessages caseId={item.id} readOnly={readOnly} />
        </> : <>
          <h2>سوابق ویزیت</h2>
          {error && !editing ? <p role="alert">{error}</p> : null}
          {notice ? <p role="status">{notice}</p> : null}
          {!visits && !error ? <LoadingSkeleton variant="requests" label="در حال دریافت سوابق ویزیت" /> : null}
          {visits?.length === 0 ? <p>هنوز ویزیتی ثبت نشده است.</p> : null}
          {visits?.length ? <ol className="doctor-report-list">{visits.slice(page * 5, page * 5 + 5).map((visit, index) => {
            const previous = visits[page * 5 + index + 1];
            return <li key={visit.id}>
              <header className="doctor-section-head">
                <strong><time dateTime={visit.visitedAt.toISOString().slice(0, 10)}>{date.format(visit.visitedAt)}</time></strong>
                {page === 0 && index === 0 ? <span className="doctor-status">آخرین ویزیت</span> : null}
              </header>
              {!visit.editable ? <p className="doctor-section-note">ثبت‌شده توسط {visit.doctor.firstName} {visit.doctor.lastName} · فقط‌خواندنی</p> : null}
              <dl className="doctor-visit-measurements">
                <div><dt>قد</dt><dd>{measurement(visit.heightCm, "سانتی‌متر", previous?.heightCm)}</dd></div>
                <div><dt>وزن</dt><dd>{measurement(visit.weightKg, "کیلوگرم", previous?.weightKg)}</dd></div>
              </dl>
              {visit.notes ? <p dir="auto">{visit.notes}</p> : null}
              <VisitVersions visit={visit} />
              {!readOnly && visit.editable ? editing === visit.id ? <div className="portal-composer doctor-visit-form">
                <form onSubmit={save}>
                  <VisitFields visit={visit} />
                  {error ? <p role="alert">{error}</p> : null}
                  <div className="doctor-pager">
                    <button className="button button-primary" type="submit" disabled={saving}>ذخیرهٔ اصلاح</button>
                    <button className="button button-secondary" type="button" disabled={saving} onClick={() => { setEditing(undefined); setError(""); }}>لغو</button>
                  </div>
                </form>
              </div> : <div>
                <button type="button" className="button button-secondary" disabled={saving} onClick={() => { setEditing(visit.id); setError(""); setNotice(""); }}>اصلاح ویزیت</button>
              </div> : null}
            </li>;
          })}</ol> : null}
          {visits && visits.length > 5 ? <div className="doctor-pager">
            <button type="button" className="button button-secondary" disabled={Boolean(editing) || !page} onClick={() => setPage(page - 1)}>ویزیت‌های جدیدتر</button>
            <button type="button" className="button button-secondary" disabled={Boolean(editing) || (page + 1) * 5 >= visits.length} onClick={() => setPage(page + 1)}>ویزیت‌های قدیمی‌تر</button>
          </div> : null}
          {visits && !readOnly && !editing ? <details className="portal-composer doctor-visit-form">
            <summary>ثبت ویزیت جدید</summary>
            <form key={formVersion} onSubmit={save}>
              <VisitFields />
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "در حال ثبت…" : "ثبت ویزیت"}</button>
            </form>
          </details> : null}
        </>}
      </section>
    </div>
  </div>;
}
