"use client";

import { useEffect, useState } from "react";
import { CaseMessages } from "@/components/portal/case-messages";

type Item = { caseId: string; caseNumber: string; date: string; label: string | null; doctorAssigned: boolean; supportAssigned: boolean; readOnly: boolean };
type Inbox = { items: Item[]; overview: boolean };
const dateFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });

export function CaseInbox() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [choice, setChoice] = useState<string>();
  const selected = inbox?.items.find((item) => item.caseId === choice) ?? inbox?.items[0];

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/cases/inbox", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error();
      const data = await response.json() as Inbox;
      if (!controller.signal.aborted) setInbox(data);
    }).catch(() => {
      if (!controller.signal.aborted) { setInbox(null); setError("دریافت پیام‌ها انجام نشد."); }
    });
    return () => controller.abort();
  }, [refresh]);

  return <div className={inbox?.overview || !selected ? "" : "guardian-inbox"}>
    <section className="pt-card guardian-portal-card">
      <h1>پیام‌های بیماران</h1>
      {inbox?.overview ? <p>آخرین پیام هر پرونده و وضعیت تخصیص تیم.</p> : null}
      <button type="button" className="button button-secondary" onClick={() => { setError(""); setRefresh((n) => n + 1); }}>تازه‌سازی فهرست</button>
      {error ? <p role="alert">{error}</p> : !inbox ? <p role="status">در حال دریافت پیام‌ها…</p> : null}
      {inbox && !inbox.items.length ? <p>هنوز پیامی از بیماران در این بخش ثبت نشده است.</p> : null}
      {inbox?.items.map((item) => inbox.overview ? <div className="guardian-doctor" key={item.caseId}>
        <strong><bdi>{item.caseNumber}</bdi></strong><time dateTime={item.date}>{dateFormat.format(new Date(item.date))}</time>
        <span>{item.doctorAssigned ? "پزشک تخصیص یافته" : "بدون پزشک"}</span>
        <span>{item.supportAssigned ? "پشتیبان تخصیص یافته" : "بدون پشتیبان"}</span>
      </div> : <button key={item.caseId} type="button" className="button button-secondary" aria-pressed={item.caseId === selected?.caseId}
        onClick={() => setChoice(item.caseId)}>{item.label} · <bdi>{item.caseNumber}</bdi></button>)}
    </section>
    {!inbox?.overview && selected ? <section className="pt-card guardian-portal-card guardian-inbox-thread">
      <h2>گفتگوی {selected.label}</h2>
      <CaseMessages key={selected.caseId} caseId={selected.caseId} readOnly={selected.readOnly} />
    </section> : null}
  </div>;
}
