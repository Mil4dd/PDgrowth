"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Message = {
  id: string;
  body: string;
  createdAt: string;
  author: { firstName: string; lastName: string; role: string };
};

const dateFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tehran" });
const roles: Record<string, string> = { GUARDIAN: "سرپرست", DOCTOR: "پزشک", SUPPORT: "پشتیبان" };

export function CaseMessages({ caseId, readOnly, initialMessage = "" }: { caseId: string; readOnly: boolean; initialMessage?: string }) {
  const endpoint = `/api/cases/${caseId}/conversation`;
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [body, setBody] = useState(initialMessage);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal });
      if (!response.ok) throw new Error();
      const data = await response.json() as { messages: Message[] };
      setMessages(data.messages);
      setError("");
    } catch {
      if (signal?.aborted) return;
      setMessages(null);
      setError("دریافت گفتگو انجام نشد. دوباره تلاش کنید.");
    }
  }, [endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !body.trim()) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        setError(result?.error ?? "ارسال پیام انجام نشد.");
        return;
      }
      setBody("");
      await load();
    } catch {
      setError("ارسال پیام انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <button type="button" className="button button-secondary" disabled={pending} onClick={() => void load()}>تازه‌سازی پیام‌ها</button>
    <div aria-live="polite">
      {messages?.length ? <ol className="case-message-list">{messages.map((message) => <li key={message.id}>
        <strong>{message.author.firstName} {message.author.lastName} · {roles[message.author.role] ?? "عضو پرونده"}</strong>
        <time dateTime={message.createdAt}>{dateFormat.format(new Date(message.createdAt))}</time>
        <p dir="auto">{message.body}</p>
      </li>)}</ol> : messages ? <p>هنوز پیامی ثبت نشده است.</p> : !error ? <p>در حال دریافت پیام‌ها…</p> : null}
    </div>
    {readOnly ? <p>این پرونده برای ارسال پیام بسته است.</p> : <form className="case-message-form" onSubmit={send}>
      <label htmlFor="case-message">پیام برای اعضای پرونده</label>
      <textarea id="case-message" rows={4} value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} required disabled={pending} />
      <button type="submit" className="button button-primary" disabled={pending || !body.trim() || !messages}>{pending ? "در حال ارسال…" : "ارسال پیام"}</button>
    </form>}
    {error ? <p role="alert">{error}</p> : null}
  </>;
}
