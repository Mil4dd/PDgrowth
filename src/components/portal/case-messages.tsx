"use client";

import { LoadingSkeleton } from "@/components/portal/loading-skeleton";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type Message = {
  id: string;
  body: string;
  createdAt: string;
  mine: boolean;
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
  const history = useRef<HTMLDivElement>(null);
  const loadVersion = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const version = ++loadVersion.current;
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal });
      if (!response.ok) throw new Error();
      const data = await response.json() as { messages: Message[] };
      if (signal?.aborted || version !== loadVersion.current) return;
      setMessages(data.messages);
      setError("");
    } catch {
      if (signal?.aborted || version !== loadVersion.current) return;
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

  useEffect(() => {
    if (history.current && messages?.length) history.current.scrollTop = history.current.scrollHeight;
  }, [messages]);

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

  return <div className="portal-messaging">
    <div className="portal-message-toolbar">
      <span>گفتگوی اعضای پرونده</span>
      <button type="button" className="button button-secondary" disabled={pending} onClick={() => void load()}>تازه‌سازی پیام‌ها</button>
    </div>
    <div ref={history} className="portal-message-history" role="log" aria-label="پیام‌های پرونده">
      {messages?.length ? <ol className="portal-message-stream">{messages.map((message) => <li key={message.id} data-mine={message.mine}>
        <header><strong>{message.mine ? "شما" : `${message.author.firstName} ${message.author.lastName}`.trim() || roles[message.author.role] || "عضو پرونده"}</strong>
          {!message.mine ? <span>{roles[message.author.role] ?? "عضو پرونده"}</span> : null}</header>
        <p dir="auto">{message.body}</p>
        <time dateTime={message.createdAt}>{dateFormat.format(new Date(message.createdAt))}</time>
      </li>)}</ol> : messages ? <p className="portal-message-placeholder">هنوز پیامی ثبت نشده است.</p>
        : !error ? <LoadingSkeleton variant="thread" /> : null}
    </div>
    {readOnly ? <p>این پرونده برای ارسال پیام بسته است.</p> : <form className="case-message-form portal-composer" onSubmit={send}>
      <label htmlFor="case-message">پیام برای اعضای پرونده</label>
      <textarea id="case-message" rows={4} value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} required disabled={pending} />
      <div className="portal-message-toolbar"><small>{new Intl.NumberFormat("fa-IR").format(body.length)} / ۲٬۰۰۰</small><button type="submit" className="button button-primary" disabled={pending || !body.trim() || !messages}>{pending ? "در حال ارسال…" : "ارسال پیام"}</button></div>
    </form>}
    {error ? <p role="alert">{error}</p> : null}
  </div>;
}
