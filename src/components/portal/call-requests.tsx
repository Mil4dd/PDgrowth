"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LoadingSkeleton } from "@/components/portal/loading-skeleton";

type Status = "WAITING" | "IN_PROGRESS" | "DONE";
type RequestItem = {
  id: string; note: string | null; status: Status; createdAt: string; updatedAt: string;
  patientCase: { caseNumber: string; child: { firstName: string; lastName: string } };
  requester?: { firstName: string; lastName: string; phone: string };
};
const labels: Record<Status, string> = { WAITING: "در انتظار", IN_PROGRESS: "در حال رسیدگی", DONE: "انجام شد" };
const date = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const endpoint = "/api/cases/call-requests";

export function CallRequests({ caseId, readOnly = false }: { caseId?: string; readOnly?: boolean }) {
  const [items, setItems] = useState<RequestItem[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [filter, setFilter] = useState<Status | "ALL">("ALL");
  const open = items?.some((item) => item.status !== "DONE");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(caseId ? `${endpoint}?caseId=${encodeURIComponent(caseId)}` : endpoint, { signal, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "دریافت درخواست‌ها انجام نشد.");
      if (!signal?.aborted) { setItems(result.items); setError(""); }
    } catch (failure) {
      if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "دریافت درخواست‌ها انجام نشد.");
    }
  }, [caseId]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { if (!controller.signal.aborted) void load(controller.signal); });
    return () => controller.abort();
  }, [load]);

  async function save(method: "POST" | "PATCH", data: object) {
    if (busy) return;
    setBusy(true);
    setFeedback("");
    setError("");
    try {
      const response = await fetch(endpoint, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "ثبت تغییر انجام نشد.");
      if (method === "POST") setNote("");
      setFeedback(method === "POST" ? "درخواست تماس ثبت شد." : "وضعیت درخواست به‌روز شد.");
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "ثبت تغییر انجام نشد.");
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!readOnly && items && !open) void save("POST", { caseId, note });
  }

  const visible = items?.filter((item) => filter === "ALL" || item.status === filter);
  return <div className="portal-messaging portal-call-requests">
    <div className="portal-message-toolbar">
      <strong>{caseId ? "درخواست تماس با پشتیبانی" : "صف درخواست‌های تماس"}</strong>
      <button type="button" className="button button-secondary" disabled={busy} onClick={() => void load()}>تازه‌سازی</button>
    </div>
    {caseId && !readOnly ? open ? <p>یک درخواست تماس باز دارید. وضعیت آن را در فهرست زیر ببینید.</p> :
      <form className="case-message-form portal-composer" onSubmit={submit}>
        <label htmlFor="call-request-note">توضیح درخواست (اختیاری)</label>
        <textarea id="call-request-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} disabled={!items || busy} />
        <button type="submit" className="button button-primary" disabled={!items || busy}>{busy ? "در حال ثبت…" : "ثبت درخواست تماس"}</button>
      </form> : null}
    {caseId && readOnly ? <p>پرونده برای ثبت درخواست جدید بسته است.</p> : null}
    {!caseId ? <label className="portal-call-filter">وضعیت
      <select value={filter} onChange={(event) => setFilter(event.target.value as Status | "ALL")}>
        <option value="ALL">همهٔ درخواست‌ها</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label> : null}
    <div aria-live="polite">
      {!visible && !error ? <LoadingSkeleton variant="requests" /> : null}
      {visible && !visible.length ? <p className="portal-message-placeholder">درخواستی در این فهرست پیدا نشد.</p> : null}
      {visible?.length ? <ul className="case-message-list portal-call-list">{visible.map((item) => <li key={item.id}>
        <header className="portal-message-toolbar">
          <strong>{item.patientCase.child.firstName} {item.patientCase.child.lastName} · <bdi>{item.patientCase.caseNumber}</bdi></strong>
          <span className="portal-call-status" data-status={item.status}>{labels[item.status]}</span>
        </header>
        <time dateTime={item.createdAt}>ثبت: {date.format(new Date(item.createdAt))}</time>
        {item.status !== "WAITING" ? <time dateTime={item.updatedAt}>آخرین تغییر: {date.format(new Date(item.updatedAt))}</time> : null}
        {item.note ? <p dir="auto">{item.note}</p> : null}
        {item.requester ? <div className="portal-message-toolbar">
          <a href={`tel:${item.requester.phone}`}>{item.requester.firstName} {item.requester.lastName} · <bdi>{item.requester.phone}</bdi></a>
          {item.status !== "DONE" ? <button type="button" className="button button-secondary" disabled={busy}
            onClick={() => void save("PATCH", { id: item.id, status: item.status === "WAITING" ? "IN_PROGRESS" : "DONE" })}>
            {item.status === "WAITING" ? "شروع رسیدگی" : "ثبت انجام تماس"}
          </button> : null}
        </div> : null}
      </li>)}</ul> : null}
    </div>
    {feedback ? <p role="status">{feedback}</p> : null}
    {error ? <p role="alert">{error}</p> : null}
  </div>;
}
