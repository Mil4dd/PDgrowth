"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { GuardianContent } from "@/lib/guardian-content";

const endpoint = "/api/admin/guardian-content";

export function AdminGuardianContent() {
  const [data, setData] = useState<GuardianContent | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error();
      setData(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setFeedback("دریافت محتوا انجام نشد."); });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data && { ...data, warnings: data.warnings.map((item) => item.trim()).filter(Boolean) }) });
      const result = await response.json();
      setFeedback(response.ok ? "محتوای پنل والد ذخیره شد." : result.error ?? "ذخیره انجام نشد.");
    } catch { setFeedback("ذخیره انجام نشد."); }
    finally { setSaving(false); }
  }

  return <section className="pt-card guardian-portal-card">
    <h2>محتوای پنل والد</h2>
    <p>پیش از انتشار متن دارویی، آن را با بروشور رسمی محصول و مسئول پزشکی تطبیق دهید.</p>
    {data ? <form className="case-message-form" onSubmit={save}>
      {(["faq", "progress"] as const).map((key) => <details className="guardian-content-editor" key={key} open
        onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
        <summary>{key === "faq" ? "پرسش‌های پرتکرار" : "متن مراحل حمایت"}</summary>
        {data[key].map((item, index) => <fieldset className="pt-field" key={index}>
          <legend>مورد {index + 1}</legend>
          <label>عنوان<input required maxLength={200} value={item.title} onChange={(event) => setData({ ...data, [key]: data[key].map((entry, i) => i === index ? { ...entry, title: event.target.value } : entry) })} /></label>
          <label>متن<textarea required maxLength={2500} value={item.text} onChange={(event) => setData({ ...data, [key]: data[key].map((entry, i) => i === index ? { ...entry, text: event.target.value } : entry) })} /></label>
          <button type="button" className="button button-secondary" onClick={() => setData({ ...data, [key]: data[key].filter((_, i) => i !== index) })}>حذف از فهرست</button>
        </fieldset>)}
        <button type="button" className="button button-secondary" disabled={data[key].length >= 30} onClick={() => setData({ ...data, [key]: [...data[key], { title: "", text: "" }] })}>افزودن مورد</button>
      </details>)}
      <label className="pt-field">علائم هشدار، هر مورد در یک خط
        <textarea rows={5} value={data.warnings.join("\n")} onChange={(event) => setData({ ...data, warnings: event.target.value.split("\n") })} />
      </label>
      {([{ key: "warningNote", label: "راهنمای اقدام در شرایط هشدار" }, { key: "faqNote", label: "یادداشت پرسش‌ها" }, { key: "footer", label: "متن پایین پنل" }] as const).map(({ key, label }) =>
        <label className="pt-field" key={key}>{label}<textarea required maxLength={key === "footer" ? 500 : 2500} value={data[key]} onChange={(event) => setData({ ...data, [key]: event.target.value })} /></label>
      )}
      <button className="button button-primary" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره محتوا"}</button>
    </form> : !feedback ? <p>در حال دریافت محتوا…</p> : null}
    {feedback ? <p role="status">{feedback}</p> : null}
  </section>;
}
