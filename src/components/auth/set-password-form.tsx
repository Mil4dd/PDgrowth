"use client";

import { useState } from "react";

export function SetPasswordForm() {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const response = await fetch("/api/auth/password/set", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    const result = await response.json() as { error?: string };
    setSaving(false);
    if (!response.ok) return setMessage(result.error ?? "ثبت رمز ممکن نشد.");
    setPassword("");
    setMessage("رمز ثابت با موفقیت ثبت شد.");
  }

  return <form className="set-password-form" onSubmit={submit}>
    <h2>تعیین رمز ثابت</h2>
    <p>برای ورودهای بعدی، یک رمز شامل حداقل ۸ نویسه، حرف و عدد بسازید.</p>
    <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="رمز ثابت" required />
    {message ? <span role="status">{message}</span> : null}
    <button type="submit" disabled={saving}>{saving ? "در حال ثبت…" : "ثبت رمز"}</button>
  </form>;
}
