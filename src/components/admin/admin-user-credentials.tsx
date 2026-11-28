"use client";

import { Fragment, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type User = { id: string; firstName: string; lastName: string; phone: string; role: string; createdAt: string };
type SortColumn = "phone" | "role" | "createdAt";
type Sort = { column: SortColumn; direction: "ascending" | "descending" };
const groups = [
  { role: "GUARDIAN", title: "بیماران و سرپرستان", label: "سرپرست" },
  { role: "SUPPORT", title: "پشتیبان‌ها", label: "پشتیبان" },
  { role: "DOCTOR", title: "پزشکان", label: "پزشک" },
  { role: "ADMIN", title: "مدیران", label: "مدیر" },
];
const joinedDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium", timeZone: "Asia/Tehran" });
const roleOrder = new Intl.Collator("fa");
const sortableColumns = [
  { key: "phone", label: "شماره تلفن" },
  { key: "role", label: "نقش" },
  { key: "createdAt", label: "تاریخ عضویت" },
] as const;
const endpoint = "/api/admin/users/credentials";

async function request(method: "GET" | "PATCH", body?: object, signal?: AbortSignal) {
  const response = await fetch(endpoint, {
    method, signal, cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error ?? "درخواست انجام نشد. دوباره تلاش کنید.");
  return result;
}

export function AdminUserCredentials() {
  const router = useRouter();
  const [users, setUsers] = useState<User[] | null>(null);
  const [selected, setSelected] = useState<User | null>(null);
  const [sort, setSort] = useState<Sort | null>(null);
  const [pending, setPending] = useState(true);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void request("GET", undefined, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setUsers(result.users);
    }).catch(() => {
      if (!controller.signal.aborted) setFeedback({ error: true, text: "دریافت فهرست کاربران انجام نشد. صفحه را تازه‌سازی کنید." });
    }).finally(() => {
      if (!controller.signal.aborted) setPending(false);
    });
    return () => controller.abort();
  }, []);

  function toggleSort(column: SortColumn) {
    setSort((current) => {
      if (current?.column !== column) return { column, direction: "ascending" };
      if (current.direction === "ascending") return { column, direction: "descending" };
      return null;
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const phone = String(data.get("phone") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setPending(true);
    setFeedback(null);
    try {
      const result = await request("PATCH", { id: selected.id, phone: phone || undefined, password: password || undefined });
      if (result.signedOut) { router.replace("/login"); router.refresh(); return; }
      setUsers((current) => current?.map((user) => user.id === selected.id ? result.user : user) ?? null);
      setSelected(result.user);
      form.reset();
      setFeedback({ error: false, text: "اطلاعات ورود ذخیره و نشست‌های قبلی باطل شدند." });
    } catch (error) {
      setFeedback({ error: true, text: (error as Error).message });
    } finally { setPending(false); }
  }

  const editForm = selected ? <form id="admin-edit-credentials" className="case-message-form" onSubmit={save}>
      <h4>ویرایش اطلاعات ورود <bdi>{selected.phone}</bdi></h4>
      <p>فقط فیلدی را پر کنید که می‌خواهید تغییر دهید. بعد از ذخیره، کاربر باید دوباره وارد شود.</p>
      <div className="pt-field"><label htmlFor="admin-new-phone">شماره موبایل جدید</label>
        <input id="admin-new-phone" name="phone" type="tel" dir="ltr" autoComplete="off" maxLength={32} /></div>
      <div className="pt-field"><label htmlFor="admin-new-password">رمز عبور جدید</label>
        <input id="admin-new-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-describedby="admin-password-hint" />
        <small id="admin-password-hint">حداقل ۸ نویسه، شامل حرف انگلیسی و عدد.</small></div>
      <button className="button button-primary" disabled={pending}>{pending ? "در حال ذخیره…" : "ذخیره اطلاعات ورود"}</button>
      {feedback ? <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p> : null}
    </form> : null;

  const direction = sort?.direction === "descending" ? -1 : 1;
  const orderedGroups = sort?.column === "role"
    ? [...groups].sort((a, b) => direction * roleOrder.compare(a.label, b.label))
    : groups;
  const orderedUsers = users && sort && sort.column !== "role"
    ? [...users].sort((a, b) => direction * (sort.column === "phone"
      ? a.phone.localeCompare(b.phone, "en", { numeric: true })
      : Date.parse(a.createdAt) - Date.parse(b.createdAt)))
    : users;

  return <section className="pt-card">
    <div className="pt-cardhead"><h2>مدیریت کاربران</h2></div>
    {!users && pending ? <p role="status">در حال دریافت فهرست کاربران…</p> : null}
    {!users && feedback ? <p role="alert">{feedback.text}</p> : null}
    {orderedUsers && orderedGroups.map(({ role, title, label }) => {
      const members = orderedUsers.filter((user) => user.role === role);
      const headingId = `admin-users-${role.toLowerCase()}`;
      return <section className="pt-user-group" data-role={role} key={role} aria-labelledby={headingId}>
        <h3 id={headingId}>{title}</h3>
        {members.length ? <div className="pt-tablewrap pt-user-tablewrap" tabIndex={0} role="region" aria-labelledby={headingId}>
          <table className="pt-table pt-user-table" aria-labelledby={headingId}>
            <colgroup><col /><col /><col /><col /><col /></colgroup>
            <thead><tr>
              <th scope="col">نام</th>
              {sortableColumns.map(({ key, label: columnLabel }) => {
                const state = sort?.column === key ? sort.direction : "none";
                const next = state === "none" ? "صعودی" : state === "ascending" ? "نزولی" : "ترتیب اولیه";
                return <th key={key} scope="col" aria-sort={state === "none" ? undefined : state}>
                  <button type="button" className="pt-user-sort" aria-label={`${columnLabel}، ${next}`} onClick={() => toggleSort(key)}>
                    {columnLabel}<span aria-hidden="true">{state === "ascending" ? "↑" : state === "descending" ? "↓" : "↕"}</span>
                  </button>
                </th>;
              })}
              <th scope="col">عملیات</th>
            </tr></thead>
            <tbody>{members.map((user) => {
              const expanded = selected?.id === user.id;
              const name = `${user.firstName} ${user.lastName}`.trim() || "بدون نام";
              return <Fragment key={user.id}>
                <tr>
                  <th scope="row">{name}</th>
                  <td><bdi dir="ltr">{user.phone}</bdi></td>
                  <td><span className="pt-user-role">{label}</span></td>
                  <td><time dateTime={user.createdAt}>{joinedDate.format(new Date(user.createdAt))}</time></td>
                  <td><button type="button" className="button button-secondary" disabled={pending}
                    aria-label={`${expanded ? "بستن ویرایش" : "ویرایش"} ${name}، ${user.phone}`}
                    aria-expanded={expanded} aria-controls={expanded ? "admin-edit-credentials" : undefined}
                    onClick={() => { setSelected(expanded ? null : user); setFeedback(null); }}>
                    {expanded ? "بستن" : "ویرایش"}
                  </button></td>
                </tr>
                {expanded ? <tr className="pt-user-edit-row"><td colSpan={5}>{editForm}</td></tr> : null}
              </Fragment>;
            })}</tbody>
          </table>
        </div> : <p className="pt-empty">حسابی در این گروه ثبت نشده است.</p>}
      </section>;
    })}
  </section>;
}
