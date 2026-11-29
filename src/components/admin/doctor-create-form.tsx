"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type DoctorDetails = {
  id: string; firstName: string; lastName: string; phone: string;
  medicalCode: string; specialty: string | null; clinicAddress: string | null;
};

export function DoctorCreateForm({ doctor, onClose }: { doctor?: DoctorDetails; onClose?: () => void }) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(doctor ? `/api/admin/doctors/${doctor.id}` : "/api/admin/doctors", {
        method: doctor ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "ذخیرهٔ اطلاعات پزشک انجام نشد.");
      if (!doctor) form.reset();
      setNotice(doctor ? "اطلاعات پزشک ذخیره شد." : "حساب پزشک ساخته شد. پزشک می‌تواند با همین شماره و کد یک‌بارمصرف وارد شود.");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "ذخیرهٔ اطلاعات پزشک انجام نشد.");
    } finally { setSaving(false); }
  }

  return <form className="doctor-create" onSubmit={submit}>
    <h3>{doctor ? "ویرایش اطلاعات پزشک" : "افزودن پزشک"}</h3>
    <div className="doctor-create-grid">
      <label>نام<input name="firstName" defaultValue={doctor?.firstName} required maxLength={60} autoComplete="off" /></label>
      <label>نام خانوادگی<input name="lastName" defaultValue={doctor?.lastName} required maxLength={80} autoComplete="off" /></label>
      <label>شماره موبایل ورود<input name="phone" defaultValue={doctor?.phone} required inputMode="tel" dir="ltr" placeholder="09xxxxxxxxx" autoComplete="off" /></label>
      <label>کد نظام پزشکی<input name="medicalCode" defaultValue={doctor?.medicalCode} required inputMode="numeric" dir="ltr" maxLength={10} autoComplete="off" /></label>
      <label className="wide">تخصص<input name="specialty" defaultValue={doctor?.specialty ?? ""} maxLength={80} autoComplete="off" /></label>
      <label className="wide">آدرس مطب<input name="clinicAddress" defaultValue={doctor?.clinicAddress ?? ""} maxLength={500} autoComplete="off" /></label>
    </div>
    {error ? <p className="review-error" role="alert">{error}</p> : null}
    {notice ? <p className="doctor-create-notice" role="status">{notice}</p> : null}
    <footer>
      {onClose ? <button type="button" className="button button-secondary" disabled={saving} onClick={onClose}>بستن</button> : null}
      <button type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : doctor ? "ذخیره اطلاعات پزشک" : "ساخت حساب پزشک"}</button>
    </footer>
  </form>;
}
