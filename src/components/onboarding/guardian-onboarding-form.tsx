"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PersianDatePicker } from "@/components/portal/persian-date-picker";
import Link from "next/link";

const steps = ["کودک", "سرپرست", "پزشک"];

export function GuardianOnboardingForm({ addingChild = false }: { addingChild?: boolean }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  function nextStep(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setStep((current) => Math.min(current + 1, 2));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding/guardian", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(form)) });
      const result = await response.json().catch(() => null) as { error?: string; caseId?: string } | null;
      if (!response.ok || !result?.caseId) throw new Error(result?.error ?? "ثبت پرونده انجام نشد.");
      router.replace(`/panel/guardian?case=${encodeURIComponent(result.caseId)}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "ثبت پرونده انجام نشد.");
    } finally { setSaving(false); }
  }

  return <section className="onboarding-shell">
    <header className="onboarding-header"><div><span>تکمیل پرونده</span><h1>اطلاعات کودک را ثبت کنید</h1><p>این اطلاعات برای بررسی اولیه و ارتباط با پزشک استفاده می‌شود.</p></div><strong>{step + 1} از 3</strong></header>
    <ol className="onboarding-progress">{steps.map((label, index) => <li key={label} className={index === step ? "current" : index < step ? "done" : ""}><i>{index < step ? "✓" : index + 1}</i><span>{label}</span></li>)}</ol>
    <form className="onboarding-form" onSubmit={step === 2 ? submit : nextStep}>
      <div hidden={step !== 0} className="onboarding-step">
        <div className="form-heading"><h2>مشخصات کودک</h2><p>اطلاعات دقیق کودک صاحب پرونده را وارد کنید.</p></div>
        <div className="form-grid"><label>نام کودک<input name="childFirstName" required={step === 0} /></label><label>نام خانوادگی کودک<input name="childLastName" required={step === 0} /></label><label>کد ملی کودک<input name="childNationalId" inputMode="numeric" pattern="[0-9۰-۹٠-٩]{10}" maxLength={10} dir="ltr" required={step === 0} /><small>پرونده با کد ملی کودک ثبت می‌شود.</small></label><PersianDatePicker label="تاریخ تولد" name="birthDate" kind="birth" required={step === 0} /><label className="full">جنسیت<select name="gender" defaultValue="unspecified"><option value="unspecified">تمایل ندارم اعلام کنم</option><option value="female">دختر</option><option value="male">پسر</option></select></label></div>
      </div>
      <div hidden={step !== 1} className="onboarding-step">
        <div className="form-heading"><h2>مشخصات سرپرست</h2><p>مشخصات فردی که با تیم درمان در ارتباط است.</p></div>
        <div className="form-grid"><label>نام<input name="guardianFirstName" autoComplete="given-name" required={step === 1} /></label><label>نام خانوادگی<input name="guardianLastName" autoComplete="family-name" required={step === 1} /></label><label className="full">کد ملی سرپرست<input name="guardianNationalId" inputMode="numeric" pattern="[0-9۰-۹٠-٩]{10}" maxLength={10} dir="ltr" required={step === 1} /><small>کد ملی به‌صورت رمزنگاری‌شده نگهداری می‌شود.</small></label><label className="full">نسبت با کودک<select name="relationship" required={step === 1} defaultValue=""><option value="" disabled>انتخاب کنید</option><option value="مادر">مادر</option><option value="پدر">پدر</option><option value="قیم قانونی">قیم قانونی</option><option value="سایر">سایر</option></select></label></div>
      </div>
      <div hidden={step !== 2} className="onboarding-step">
        <div className="form-heading"><h2>پزشک کودک</h2><p>پشتیبانی پس از بررسی، ارتباط پرونده با پزشک را تأیید می‌کند.</p></div>
        <div className="form-grid"><label className="full">نام پزشک<input name="doctorName" placeholder="مثلاً دکتر محمد احمدی" required={step === 2} /></label><label className="full">کد نظام پزشکی <small>(در صورت اطلاع)</small><input name="doctorMedicalCode" inputMode="numeric" dir="ltr" /></label></div>
        <label className="review-consent"><input type="checkbox" required={step === 2} /><span>درستی اطلاعات واردشده و اجازه پردازش آن‌ها برای تشکیل پرونده را تأیید می‌کنم.</span></label>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <footer className="form-actions">{step > 0 ? <button type="button" className="back-action" disabled={saving} onClick={() => { setError(""); setStep((current) => current - 1); }}>مرحله قبل</button> : addingChild ? <Link className="back-action" href="/panel/guardian">بازگشت به پنل بیمار</Link> : <span />}<button type="submit" className="primary-action" disabled={saving}>{saving ? "در حال ثبت…" : step === 2 ? "ساخت پرونده" : "ادامه"}</button></footer>
    </form>
  </section>;
}
