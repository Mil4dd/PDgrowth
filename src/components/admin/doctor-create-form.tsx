"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DoctorCreateForm() {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true); setError(""); setNotice("");
    const response = await fetch("/api/admin/doctors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setError(result.error ?? "ساخت حساب پزشک انجام نشد.");
    form.reset();
    setNotice("حساب پزشک ساخته شد. پزشک می‌تواند با همین شماره و کد یک‌بارمصرف وارد شود.");
    router.refresh();
  }

  return <form className="doctor-create" onSubmit={submit}>
    <h3>افزودن پزشک</h3>
    <div className="doctor-create-grid">
      <label>نام<input name="firstName" required maxLength={60} autoComplete="off" /></label>
      <label>نام خانوادگی<input name="lastName" required maxLength={80} autoComplete="off" /></label>
      <label>شماره موبایل<input name="phone" required inputMode="tel" dir="ltr" placeholder="09xxxxxxxxx" autoComplete="off" /></label>
      <label>کد نظام پزشکی<input name="medicalCode" required inputMode="numeric" dir="ltr" maxLength={10} autoComplete="off" /></label>
      <label className="wide">تخصص<input name="specialty" maxLength={80} placeholder="مثلاً فوق تخصص غدد کودکان" autoComplete="off" /></label>
    </div>
    {error ? <p className="review-error" role="alert">{error}</p> : null}
    {notice ? <p className="doctor-create-notice" role="status">{notice}</p> : null}
    <footer><button type="submit" disabled={saving}>{saving ? "در حال ذخیره…" : "ساخت حساب پزشک"}</button></footer>
  </form>;
}
