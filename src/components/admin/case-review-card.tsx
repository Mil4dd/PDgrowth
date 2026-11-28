"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Support = { id: string; name: string; employeeCode: string };
type CaseReviewCardProps = { caseId: string; caseNumber: string; childName: string; guardianName: string; guardianPhone: string; doctorName: string; doctorMedicalCode: string | null; childNationalIdLast4: string; createdAt: string; supports: Support[] };

export function CaseReviewCard(props: CaseReviewCardProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  async function approve() {
    setSaving(true); setError("");
    const response = await fetch(`/api/admin/cases/${props.caseId}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ supportIds: selected }) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "تأیید پرونده انجام نشد.");
    router.refresh();
  }
  return <article className="review-card">
    <header><div><span>{props.caseNumber}</span><h2>{props.childName}</h2></div><time>{props.createdAt}</time></header>
    <dl><div><dt>سرپرست</dt><dd>{props.guardianName}</dd><small dir="ltr">{props.guardianPhone}</small></div><div><dt>کد ملی کودک</dt><dd>••••••{props.childNationalIdLast4}</dd></div><div><dt>پزشک معرفی‌شده</dt><dd>{props.doctorName}</dd><small>{props.doctorMedicalCode ? `نظام پزشکی ${props.doctorMedicalCode}` : "بدون کد نظام پزشکی"}</small></div></dl>
    <fieldset><legend>تخصیص پشتیبان</legend><div className="support-options">{props.supports.map((support) => <label key={support.id}><input type="checkbox" checked={selected.includes(support.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, support.id] : current.filter((id) => id !== support.id))} /><span><strong>{support.name}</strong><small>{support.employeeCode}</small></span></label>)}</div></fieldset>
    {error ? <p className="review-error" role="alert">{error}</p> : null}
    <footer><button type="button" onClick={approve} disabled={saving || !selected.length}>{saving ? "در حال تأیید…" : "تأیید و فعال‌سازی پرونده"}</button></footer>
  </article>;
}
