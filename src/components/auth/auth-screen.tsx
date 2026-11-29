"use client";

import { animate, stagger } from "animejs";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

type AuthScreenProps = { mode: "login" | "register" };

function ArrowRightIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PhoneIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M8.4 3.5H6.7A2.2 2.2 0 004.5 5.7c0 7.6 6.2 13.8 13.8 13.8a2.2 2.2 0 002.2-2.2v-1.7l-4.1-1-1 2.1a12.2 12.2 0 01-8.1-8.1l2.1-1-1-4.1z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>;
}

function LockIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10" width="15" height="10" rx="3" stroke="currentColor" strokeWidth="1.6" /><path d="M8 10V7.5a4 4 0 018 0V10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

function EyeIcon({ open }: { open: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">{open ? <><path d="M3 12s3.4-5 9-5 9 5 9 5-3.4 5-9 5-9-5-9-5z" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.6" /></> : <><path d="M4 4l16 16M9.8 7.3A9.2 9.2 0 0112 7c5.6 0 9 5 9 5a14.7 14.7 0 01-2.1 2.5M6.3 8.5A14.5 14.5 0 003 12s3.4 5 9 5a9.2 9.2 0 002.2-.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></>}</svg>;
}

export function AuthScreen({ mode }: AuthScreenProps) {
  const isRegister = mode === "register";
  const [loginMethod, setLoginMethod] = useState<"otp" | "password">("otp");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const phoneId = useId();
  const passwordId = useId();
  const otpId = useId();

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const endpoint = challengeId ? "/api/auth/otp/verify" : (!isRegister && loginMethod === "password" ? "/api/auth/password" : "/api/auth/otp/request");
      const payload = challengeId ? { challengeId, code: otpCode } : (!isRegister && loginMethod === "password" ? { phone, password } : { phone, mode });
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => null) as { error?: string; challengeId?: string; redirectTo?: string } | null;
      if (!response.ok || !result) throw new Error(result?.error ?? "انجام درخواست ممکن نشد.");
      if (result.challengeId) setChallengeId(result.challengeId);
      if (result.redirectTo) window.location.assign(result.redirectTo);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "خطای غیرمنتظره‌ای رخ داد.");
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = rootRef.current;
    if (!root) return;
    animate(root.querySelectorAll("[data-auth-reveal]"), {
      opacity: { from: 0, to: 1 }, translateY: { from: 16, to: 0 }, duration: 520,
      delay: stagger(65), ease: "out(3)",
    });
  }, [mode]);

  return (
    <main className="auth-page auth-entry" ref={rootRef}>
      <div className="auth-entry-card">
      <section className="auth-workspace">
        <div className="auth-topline" data-auth-reveal>
          <Link className="auth-brand" href="/" aria-label="PDgrowth">
            <span className="auth-brand-logo"><Image src="/brand-logo" alt="" width={48} height={48} priority /></span>
            <strong>PDgrowth</strong>
          </Link>
        </div>
        <div className="auth-panel">
          <header data-auth-reveal>
            <h1>{challengeId ? "تأیید شماره موبایل" : isRegister ? "ثبت‌نام" : "ورود به حساب"}</h1>
            <p>{challengeId ? <>کد پیامکی ارسال‌شده به <bdi>{phone}</bdi> را وارد کنید.</> : isRegister ? "شماره موبایل سرپرست را وارد کنید." : "با شماره موبایل خود وارد شوید."}</p>
          </header>
          {!isRegister && !challengeId ? <div className="auth-methods" role="tablist" aria-label="روش ورود" data-auth-reveal>
            <button type="button" role="tab" aria-selected={loginMethod === "otp"} disabled={isSubmitting} onClick={() => { setLoginMethod("otp"); setError(""); }}>کد پیامکی</button>
            <button type="button" role="tab" aria-selected={loginMethod === "password"} disabled={isSubmitting} onClick={() => { setLoginMethod("password"); setError(""); }}>رمز ثابت</button>
          </div> : null}
          <form className="polished-auth-form" data-auth-reveal onSubmit={submitAuth}>
            {!challengeId ? <div className="auth-field">
              <label htmlFor={phoneId}>شماره موبایل {isRegister ? "سرپرست" : ""}</label>
              <div className="input-shell"><PhoneIcon /><input id={phoneId} name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} required /><span className="country-code" aria-hidden="true">+۹۸</span></div>
            </div> : <div className="auth-field otp-field">
              <label htmlFor={otpId}>کد تأیید</label>
              <div className="auth-otp-boxes" dir="ltr">
                <div className="auth-otp-digits" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, index) => <span key={index} data-next={index === Math.min(otpCode.length, 5)}>{otpCode[index] ? "۰۱۲۳۴۵۶۷۸۹"[Number(otpCode[index])] : ""}</span>)}
                </div>
                <input id={otpId} name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" autoFocus value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15)).replace(/\D/g, "").slice(0, 6))} />
              </div>
              <small>کد تا ۲ دقیقه معتبر است.</small>
              <button className="change-phone" type="button" disabled={isSubmitting} onClick={() => { setChallengeId(null); setOtpCode(""); setError(""); }}>تغییر شماره یا دریافت کد جدید</button>
            </div>}
            {!isRegister && !challengeId ? <div className="auth-field auth-password-slot" aria-hidden={loginMethod !== "password" || undefined}>
              {loginMethod === "password" ? <>
                <label htmlFor={passwordId}>رمز ثابت</label>
                <div className="input-shell"><LockIcon /><input id={passwordId} name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="رمز عبور" value={password} onChange={(event) => setPassword(event.target.value)} required /><button className="visibility-button" type="button" aria-label={showPassword ? "پنهان‌کردن رمز" : "نمایش رمز"} onClick={() => setShowPassword((value) => !value)}><EyeIcon open={showPassword} /></button></div>
              </> : null}
            </div> : null}
            {isRegister && !challengeId ? <label className="consent-check"><input type="checkbox" required /><span>شرایط استفاده و نحوه پردازش اطلاعات درمانی را خوانده‌ام و می‌پذیرم.</span></label> : null}
            {error ? <p className="auth-error" role="alert">{error}</p> : null}
            <button className="auth-submit" type="submit" disabled={isSubmitting || (!!challengeId && otpCode.length !== 6)}><span>{isSubmitting ? "در حال بررسی…" : challengeId ? "تأیید و ادامه" : isRegister || loginMethod === "otp" ? "دریافت کد تأیید" : "ورود به پنل"}</span><ArrowRightIcon /></button>
          </form>
          <div className="auth-switch" data-auth-reveal><span>{isRegister ? "حساب دارید؟" : "حساب ندارید؟"}</span><Link href={isRegister ? "/login" : "/register"}>{isRegister ? "وارد شوید" : "ثبت‌نام کنید"}</Link></div>
        </div>
      </section>
      <div className="auth-entry-photo" aria-hidden="true" />
      </div>
    </main>
  );
}
