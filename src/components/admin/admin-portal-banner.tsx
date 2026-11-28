"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";

export function AdminPortalBanner() {
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("banner");
    if (!(file instanceof File) || !file.size) return;
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch("/api/portal-banner", { method: "PUT", body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "ذخیره تصویر انجام نشد.");
      form.reset();
      setVersion((previous) => previous + 1);
      setFeedback("تصویر هر دو پنل به‌روزرسانی شد.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "ذخیره تصویر انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="pt-card guardian-portal-card">
    <h2>بنر مناسبتی مشترک</h2>
    <p>این تصویر در خانهٔ والد و نمای کلی پشتیبانی نمایش داده می‌شود.</p>
    <div className="guardian-portal-photo"><Image unoptimized fill src={`/api/portal-banner?v=${version}`} alt="بنر فعلی" /></div>
    <form className="case-message-form" onSubmit={save}>
      <label className="pt-field">تصویر جدید (JPG، PNG یا WebP، حداکثر ۴ مگابایت)
        <input name="banner" type="file" accept="image/jpeg,image/png,image/webp" required />
      </label>
      <button className="button button-primary" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره بنر"}</button>
    </form>
    {feedback ? <p role="status">{feedback}</p> : null}
  </section>;
}
