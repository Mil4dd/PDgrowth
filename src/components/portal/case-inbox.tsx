"use client";

import { useEffect, useState } from "react";
import { CaseMessages } from "@/components/portal/case-messages";
import { LoadingSkeleton } from "@/components/portal/loading-skeleton";

type Item = { caseId: string; caseNumber: string; date: string; label: string | null; doctorAssigned: boolean; supportAssigned: boolean; readOnly: boolean };
type Inbox = { items: Item[] };
const dateFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const numberFormat = new Intl.NumberFormat("fa-IR");
const pageSize = 12;

export function CaseInbox({ overviewMode = false, onOpenCase }: {
  overviewMode?: boolean; onOpenCase?: (caseId: string) => void;
}) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [choice, setChoice] = useState<string>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const items = inbox?.items.filter((item) => `${item.label ?? ""} ${item.caseNumber}`.toLowerCase().includes(search.trim().toLowerCase()));
  const selected = items?.find((item) => item.caseId === choice) ?? items?.[0];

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

  function refreshList() {
    setError("");
    setPage(0);
    setRefresh((n) => n + 1);
  }

  if (overviewMode) {
    const total = items?.length ?? 0;
    const start = page * pageSize;
    return <section className="pt-card guardian-portal-card portal-inbox-overview" aria-labelledby="patient-message-overview">
      <header className="portal-inbox-overview-toolbar">
        <div>
          <h1 id="patient-message-overview">پیگیری پیام‌های بیماران</h1>
          <p>زمان آخرین پیام والد و وضعیت تخصیص تیم هر پرونده</p>
        </div>
        <button type="button" className="button button-secondary" onClick={refreshList}>تازه‌سازی فهرست</button>
      </header>
      <label className="portal-inbox-overview-search">جست‌وجوی پرونده
        <input className="portal-inbox-search" type="search" value={search} placeholder="شماره پرونده" onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
      </label>
      {error ? <p role="alert">{error}</p> : !items ? <LoadingSkeleton variant="list" /> : total ? <>
        <div className="portal-inbox-overview-table" role="region" aria-label="فهرست پرونده‌های دارای پیام" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">شماره پرونده</th><th scope="col">آخرین پیام والد</th><th scope="col">پزشک</th><th scope="col">پشتیبان</th></tr></thead>
            <tbody>{items.slice(start, start + pageSize).map((item) => <tr key={item.caseId}>
              <th scope="row"><bdi>{item.caseNumber}</bdi></th>
              <td><time dateTime={item.date}>{dateFormat.format(new Date(item.date))}</time></td>
              <td><span className="portal-inbox-assignment" data-assigned={item.doctorAssigned}>{item.doctorAssigned ? "تخصیص‌یافته" : "تخصیص‌نیافته"}</span></td>
              <td><span className="portal-inbox-assignment" data-assigned={item.supportAssigned}>{item.supportAssigned ? "تخصیص‌یافته" : "تخصیص‌نیافته"}</span></td>
            </tr>)}</tbody>
          </table>
        </div>
        <footer className="portal-inbox-overview-toolbar">
          <span role="status">نمایش {numberFormat.format(start + 1)} تا {numberFormat.format(Math.min(start + pageSize, total))} از {numberFormat.format(total)} پرونده</span>
          {total > pageSize ? <div className="doctor-pager">
            <button type="button" className="button button-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>صفحهٔ قبل</button>
            <button type="button" className="button button-secondary" disabled={start + pageSize >= total} onClick={() => setPage(page + 1)}>صفحهٔ بعد</button>
          </div> : null}
        </footer>
      </> : <p className="portal-message-placeholder">{inbox?.items.length ? "پرونده‌ای با این شماره پیدا نشد." : "هنوز پیامی از بیماران ثبت نشده است."}</p>}
    </section>;
  }

  return <div className="guardian-inbox portal-inbox">
    <section className="pt-card guardian-portal-card portal-inbox-list">
      <h1>درخواست‌ها و پیام‌های بیماران</h1>
      <button type="button" className="button button-secondary" onClick={refreshList}>تازه‌سازی فهرست</button>
      {error ? <p role="alert">{error}</p> : !inbox ? <LoadingSkeleton variant="list" /> : null}
      {inbox && !inbox.items.length ? <p>هنوز پیامی از بیماران در این بخش ثبت نشده است.</p> : null}
      {inbox?.items.length ? <input className="portal-inbox-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="نام بیمار یا شماره پرونده" aria-label="جست‌وجوی گفتگوها" /> : null}
      {inbox?.items.length && !items?.length ? <p>گفتگویی با این جست‌وجو پیدا نشد.</p> : null}
      <div className="portal-inbox-choices">
      {items?.map((item) => <button key={item.caseId} type="button" className="portal-inbox-choice" aria-pressed={item.caseId === selected?.caseId}
        onClick={() => setChoice(item.caseId)}><strong>{item.label}</strong><span><bdi>{item.caseNumber}</bdi> · {dateFormat.format(new Date(item.date))}</span></button>)}
      </div>
    </section>
    <section className="pt-card guardian-portal-card guardian-inbox-thread portal-inbox-main">
      <h2>{selected ? `گفتگوی ${selected.label}` : "گفتگوی پرونده"}</h2>
      {selected && onOpenCase ? <button type="button" className="button button-secondary" onClick={() => onOpenCase(selected.caseId)}>خلاصه و ویزیت‌های پرونده</button> : null}
      {selected ? <CaseMessages key={selected.caseId} caseId={selected.caseId} readOnly={selected.readOnly} />
        : inbox ? <p className="portal-message-placeholder">هنوز گفتگویی برای نمایش وجود ندارد.</p>
          : !error ? <div className="portal-message-history"><LoadingSkeleton variant="thread" decorative /></div> : null}
    </section>
  </div>;
}
