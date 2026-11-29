"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DoctorOption } from "@/components/admin/case-review-card";

type Props = { caseId: string; currentDoctorId: string | null; currentHistoryAccess: boolean; suggestedDoctorId: string | null; doctors: DoctorOption[] };

export function CaseDoctorAssign({ caseId, currentDoctorId, currentHistoryAccess, suggestedDoctorId, doctors }: Props) {
  const [doctorId, setDoctorId] = useState(currentDoctorId ?? suggestedDoctorId ?? "");
  const [canViewPreviousVisits, setCanViewPreviousVisits] = useState(currentHistoryAccess);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function assign() {
    setSaving(true); setError("");
    const response = await fetch(`/api/admin/cases/${caseId}/doctor`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId, canViewPreviousVisits }) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "تخصیص پزشک انجام نشد.");
    router.refresh();
  }

  if (!doctors.length) return <p className="assign-hint">ابتدا از بخش پزشکان یک حساب پزشک بسازید.</p>;
  return <div className="doctor-assign">
    <select aria-label="انتخاب پزشک" value={doctorId} onChange={(event) => { setDoctorId(event.target.value); setCanViewPreviousVisits(event.target.value === currentDoctorId && currentHistoryAccess); }}>
      <option value="" disabled>انتخاب پزشک</option>
      {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.medicalCode}{doctor.id === suggestedDoctorId ? " (مطابق معرفی والد)" : ""}</option>)}
    </select>
    <label className="visit-access-check"><input type="checkbox" checked={canViewPreviousVisits} disabled={saving || !doctorId} onChange={(event) => setCanViewPreviousVisits(event.target.checked)} /> اجازهٔ مشاهدهٔ ویزیت‌های قبلی</label>
    <button type="button" onClick={assign} disabled={saving || !doctorId || (doctorId === currentDoctorId && canViewPreviousVisits === currentHistoryAccess)}>{saving ? "در حال ثبت…" : doctorId === currentDoctorId ? "ذخیرهٔ دسترسی" : currentDoctorId ? "تغییر پزشک" : "تخصیص پزشک"}</button>
    {error ? <p className="review-error" role="alert">{error}</p> : null}
  </div>;
}
