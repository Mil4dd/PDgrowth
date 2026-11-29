"use client";

import { useEffect, useState } from "react";

type Assignment = {
  id: string;
  title: string;
  createdAt: string;
  actor: string | null;
  before: string[];
  after: string[];
};

const dateTime = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });

export function CaseAssignmentHistory({ caseId }: { caseId: string }) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<Assignment[]>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void fetch(`/api/admin/cases/${encodeURIComponent(caseId)}/assignment-history`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json() as { events: Assignment[] };
        if (!controller.signal.aborted) { setEvents(result.events); setError(""); }
      })
      .catch(() => { if (!controller.signal.aborted) setError("دریافت تاریخچهٔ انتقال انجام نشد."); });
    return () => controller.abort();
  }, [open, caseId, attempt]);

  return <details className="pt-history assignment-history" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>تاریخچهٔ انتقال پرونده</summary>
    {error ? <div>
      <p role="alert">{error}</p>
      <button type="button" className="button button-secondary" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>تلاش دوباره</button>
    </div> : !events ? <p role="status">در حال دریافت تاریخچه…</p> : events.length ? <ol>
      {events.map((event) => <li key={event.id}>
        <strong>{event.title}</strong>
        <time dateTime={event.createdAt}>{dateTime.format(new Date(event.createdAt))}</time>
        <dl>
          <div><dt>قبل</dt><dd>{event.before.join("، ") || "تخصیصی ثبت نشده"}</dd></div>
          <div><dt>بعد</dt><dd>{event.after.join("، ") || "بدون تخصیص"}</dd></div>
          <div><dt>انجام‌دهنده</dt><dd>{event.actor || "ثبت نشده"}</dd></div>
        </dl>
      </li>)}
    </ol> : <p>برای این پرونده رویدادی در تاریخچهٔ انتقال ثبت نشده است.</p>}
  </details>;
}
