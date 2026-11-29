"use client";

import { useState } from "react";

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

const number = new Intl.NumberFormat("fa-IR");
const pageSize = 12;
export const caseStatusLabels: Record<string, string> = {
  ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر نظر شما",
  FOLLOW_UP: "در حال پیگیری", CLOSED: "بسته‌شده", PENDING_REVIEW: "در انتظار بررسی", ARCHIVED: "بایگانی",
};

function searchText(value: string) {
  return value.trim().toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک");
}

export function DoctorWorkspace({ cases, attentionCount, onOpen }: {
  cases: CaseItem[]; attentionCount: number; onOpen: (caseId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [page, setPage] = useState(0);
  const visible = cases.filter((item) => (!attentionOnly || item.needsAttention)
    && searchText(`${item.child.firstName} ${item.child.lastName} ${item.caseNumber}`).includes(searchText(query)));
  const start = page * pageSize;

  return <section className="pt-card doctor-section doctor-patients">
    <header className="doctor-section-head">
      <h1>بیماران معرفی‌شده</h1>
      <span className="doctor-status">{number.format(cases.length)} پرونده</span>
    </header>
    <div className="doctor-patient-toolbar">
      <label>جست‌وجوی بیمار<input type="search" value={query} placeholder="نام بیمار یا شماره پرونده" onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></label>
      <label><input type="checkbox" checked={attentionOnly} onChange={(event) => { setAttentionOnly(event.target.checked); setPage(0); }} /> نیازمند نظر شما ({number.format(attentionCount)})</label>
    </div>
    {visible.length ? <>
      <div className="doctor-patient-table" tabIndex={0} role="region" aria-label="فهرست بیماران">
        <table>
          <thead><tr><th scope="col">نام بیمار</th><th scope="col">شماره پرونده</th><th scope="col">سرپرست</th><th scope="col">وضعیت</th><th scope="col">اقدام</th></tr></thead>
          <tbody>{visible.slice(start, start + pageSize).map((item) => <tr key={item.id}>
            <th scope="row">{item.child.firstName} {item.child.lastName}</th>
            <td><bdi>{item.caseNumber}</bdi></td>
            <td>{item.guardian ? `${item.guardian.guardian.user.firstName} ${item.guardian.guardian.user.lastName}` : "—"}</td>
            <td><span className={`doctor-status${item.needsAttention ? " doctor-status--attention" : ""}`}>{item.needsAttention ? "نیازمند نظر شما" : caseStatusLabels[item.status]}</span></td>
            <td><button type="button" className="button button-secondary" onClick={() => onOpen(item.id)}>مشاهده پرونده</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <footer className="doctor-section-head">
        <span role="status">نمایش {number.format(start + 1)} تا {number.format(Math.min(start + pageSize, visible.length))} از {number.format(visible.length)} پرونده</span>
        {visible.length > pageSize ? <div className="doctor-pager">
          <button type="button" className="button button-secondary" disabled={!page} onClick={() => setPage(page - 1)}>قبلی</button>
          <button type="button" className="button button-secondary" disabled={start + pageSize >= visible.length} onClick={() => setPage(page + 1)}>بعدی</button>
        </div> : null}
      </footer>
    </> : <p className="portal-message-placeholder">{cases.length ? "پرونده‌ای با این فیلتر پیدا نشد." : "هنوز بیماری به شما تخصیص داده نشده است."}</p>}
  </section>;
}
