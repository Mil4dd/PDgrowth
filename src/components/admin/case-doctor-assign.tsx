"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DoctorOption } from "@/components/admin/case-review-card";

type Props = { caseId: string; currentDoctorId: string | null; suggestedDoctorId: string | null; doctors: DoctorOption[] };

export function CaseDoctorAssign({ caseId, currentDoctorId, suggestedDoctorId, doctors }: Props) {
  const [doctorId, setDoctorId] = useState(currentDoctorId ?? suggestedDoctorId ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function assign() {
    setSaving(true); setError("");
    const response = await fetch(`/api/admin/cases/${caseId}/doctor`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doctorId }) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "تخصیص پزشک انجام نشد.");
    router.refresh();
  }

  if (!doctors.length) return <p className="assign-hint">ابتدا از بخش پزشکان یک حساب پزشک بسازید.</p>;
  return <div className="doctor-assign">
    <select aria-label="انتخاب پزشک" value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
      <option value="" disabled>انتخاب پزشک</option>
      {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.medicalCode}{doctor.id === suggestedDoctorId ? " (مطابق معرفی والد)" : ""}</option>)}
    </select>
    <button type="button" onClick={assign} disabled={saving || !doctorId || doctorId === currentDoctorId}>{saving ? "در حال ثبت…" : currentDoctorId ? "تغییر پزشک" : "تخصیص پزشک"}</button>
    {error ? <p className="review-error" role="alert">{error}</p> : null}
  </div>;
}
