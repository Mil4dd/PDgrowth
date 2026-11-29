"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";

const images = {
  login: {
    endpoint: "/api/login-image",
    title: "تصویر ورود و ثبت‌نام",
    description: "این عکس کنار فرم در دسکتاپ و بالای فرم در موبایل نمایش داده می‌شود.",
    size: "۱۸۰۰ × ۱۲۰۰ پیکسل (عرض × ارتفاع)",
    hint: "عکس افقی انتخاب کنید و سوژه را از بالا و کناره‌ها فاصله دهید تا در برش موبایل و دسکتاپ دیده شود.",
    saveLabel: "ذخیره تصویر ورود",
    success: "تصویر ورود و ثبت‌نام به‌روزرسانی شد.",
  },
  banner: {
    endpoint: "/api/portal-banner",
    title: "بنر مناسبتی مشترک",
    description: "این تصویر در خانهٔ والد و نمای کلی پشتیبانی نمایش داده می‌شود.",
    size: "۱۶۰۰ × ۹۰۰ پیکسل (عرض × ارتفاع)",
    hint: "متن و سوژهٔ اصلی را نزدیک مرکز تصویر قرار دهید تا هنگام برش خوانا بمانند.",
    saveLabel: "ذخیره بنر",
    success: "بنر هر دو پنل به‌روزرسانی شد.",
  },
};

function PortalImageEditor({ kind }: { kind: keyof typeof images }) {
  const image = images[kind];
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("image");
    if (!(file instanceof File) || !file.size) return;
    setSaving(true);
    setFeedback(undefined);
    try {
      const response = await fetch(image.endpoint, { method: "PUT", body: file });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "ذخیره تصویر انجام نشد.");
      }
      form.reset();
      setVersion((previous) => previous + 1);
      setFeedback({ text: image.success });
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : "ذخیره تصویر انجام نشد.", error: true });
    } finally {
      setSaving(false);
    }
  }

  const src = `${image.endpoint}?v=${version}`;
  return <section className="pt-card guardian-portal-card admin-image-editor" aria-labelledby={`${kind}-image-title`}>
    <h2 id={`${kind}-image-title`}>{image.title}</h2>
    <p>{image.description}</p>
    {kind === "login" ? <div className="admin-image-previews">
      <figure>
        <figcaption>تصویر فعلی در دسکتاپ</figcaption>
        <div className="admin-login-image-preview"><Image unoptimized fill src={src} alt="" /></div>
      </figure>
      <figure>
        <figcaption>تصویر فعلی در موبایل</figcaption>
        <div className="admin-login-image-preview admin-login-image-preview--mobile"><Image unoptimized fill src={src} alt="" /></div>
      </figure>
    </div> : <div className="guardian-portal-photo"><Image unoptimized fill src={src} alt="بنر فعلی" /></div>}
    <form className="case-message-form" onSubmit={save}>
      <label className="pt-field">انتخاب تصویر جدید
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby={`${kind}-image-guide`} required disabled={saving} />
      </label>
      <div id={`${kind}-image-guide`} className="admin-image-guide">
        <p>اندازهٔ پیشنهادی <strong>{image.size}</strong></p>
        <p>{image.hint}</p>
        <p>فرمت‌های JPG، PNG یا WebP، حداکثر ۴ مگابایت</p>
      </div>
      <button className="button button-primary" disabled={saving}>{saving ? "در حال ذخیره…" : image.saveLabel}</button>
    </form>
    {feedback ? <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p> : null}
  </section>;
}

export function AdminPortalBanner() {
  return <>
    <PortalImageEditor kind="login" />
    <PortalImageEditor kind="banner" />
  </>;
}
