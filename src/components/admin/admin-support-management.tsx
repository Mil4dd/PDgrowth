"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Support = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  status: string;
  supportProfile: { employeeCode: string } | null;
  patientCount: number;
  openCaseCount: number;
  replyCount: number;
  followUpCount: number;
  doctors: { id: string; name: string; caseCount: number }[];
};

type SupportCase = {
  id: string;
  caseNumber: string;
  status: string;
  child: { firstName: string; lastName: string };
};

type SupportWithCases = Support & { cases: SupportCase[] };

const count = new Intl.NumberFormat("fa-IR");
const caseStatuses: Record<string, string> = {
  ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر پزشک",
  FOLLOW_UP: "در حال پیگیری", CLOSED: "بسته‌شده", ARCHIVED: "بایگانی‌شده", PENDING_REVIEW: "در انتظار بررسی",
};
const accountStatuses: Record<string, string> = { ACTIVE: "فعال", SUSPENDED: "تعلیق‌شده", PENDING: "در انتظار فعال‌سازی" };

export function AdminSupportManagement({ supports }: { supports: SupportWithCases[] }) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const router = useRouter();

  async function createSupport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setNotice("");

    const response = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const result = (await response.json()) as { error?: string };
    setSaving(false);

    if (!response.ok) return setError(result.error ?? "ساخت حساب پشتیبان انجام نشد.");
    form.reset();
    setNotice("حساب پشتیبان ساخته شد. پشتیبان می‌تواند با همین شماره و کد یک‌بارمصرف وارد شود.");
    router.refresh();
  }

  async function changeStatus(supportId: string, currentStatus: string) {
    setSaving(true);
    setError("");

    // Toggle between ACTIVE and SUSPENDED
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

    const response = await fetch(`/api/admin/support/${supportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    const result = (await response.json()) as { error?: string };
    setSaving(false);

    if (!response.ok) return setError(result.error ?? "تغییر وضعیت انجام نشد.");
    router.refresh();
  }

  return (
    <section className="pt-card guardian-portal-card admin-support">
      <header className="portal-inbox-overview-toolbar">
        <div>
          <h1>تیم پشتیبانی</h1>
          <p>پرونده‌های تحت پیگیری و آمار فعالیت هر پشتیبان</p>
        </div>
        <button type="button" className="button button-secondary" disabled={refreshing} onClick={() => startRefresh(() => router.refresh())}>
          {refreshing ? "در حال تازه‌سازی…" : "تازه‌سازی آمار"}
        </button>
      </header>
      <p className="admin-support-note">آمار پرونده و پزشکان مربوط به پرونده‌های باز است. پاسخ‌ها و گزارش‌های پیگیری از ابتدای فعالیت شمرده می‌شوند.</p>
      <div className="admin-support-list">
        {supports.length ? supports.map((support) => {
          const expanded = expandedId === support.id;
          const detailsId = `support-details-${support.id}`;
          return <article className="admin-support-member" key={support.id}>
            <header className="admin-support-member-head">
              <div>
                <h2>{support.firstName} {support.lastName}</h2>
                <p>کد کارمندی <bdi>{support.supportProfile?.employeeCode ?? "—"}</bdi> · <bdi>{support.phone}</bdi></p>
              </div>
              <span className="portal-inbox-assignment" data-assigned={support.status === "ACTIVE"}>{accountStatuses[support.status] ?? support.status}</span>
            </header>
            <dl className="admin-support-metrics">
              <div><dt>بیماران تحت پیگیری</dt><dd>{count.format(support.patientCount)}</dd></div>
              <div><dt>پرونده‌های باز</dt><dd>{count.format(support.openCaseCount)}</dd></div>
              <div><dt>پزشکان همکار</dt><dd>{count.format(support.doctors.length)}</dd></div>
              <div><dt>پاسخ‌ها در گفتگو</dt><dd>{count.format(support.replyCount)}</dd></div>
              <div><dt>گزارش‌های پیگیری</dt><dd>{count.format(support.followUpCount)}</dd></div>
            </dl>
            <div className="admin-support-actions">
              <button type="button" className="button button-secondary" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedId(expanded ? null : support.id)}>
                {expanded ? "بستن جزئیات" : "پزشکان و پرونده‌ها"}
              </button>
              <button type="button" className="button button-secondary" onClick={() => changeStatus(support.id, support.status)} disabled={saving}>
                {support.status === "ACTIVE" ? "معلق کردن" : "فعال کردن"}
              </button>
            </div>
            <div id={detailsId} hidden={!expanded}>
              {expanded ? <div className="admin-support-details">
                <section>
                  <h3>پزشکان همکار</h3>
                  {support.doctors.length ? <ul>{support.doctors.map((doctor) => <li key={doctor.id}>
                    <strong>{doctor.name}</strong><span>{count.format(doctor.caseCount)} پروندهٔ باز مشترک</span>
                  </li>)}</ul> : <p>در پرونده‌های باز این پشتیبان پزشکی تخصیص نیافته است.</p>}
                </section>
                <section>
                  <h3>پرونده‌های تخصیص‌یافته</h3>
                  {support.cases.length ? <ul>{support.cases.map((item) => <li key={item.id}>
                    <div><strong>{item.child.firstName} {item.child.lastName}</strong> · <bdi>{item.caseNumber}</bdi></div>
                    <span>{caseStatuses[item.status] ?? item.status}</span>
                  </li>)}</ul> : <p>پرونده‌ای تخصیص نیافته است.</p>}
                </section>
              </div> : null}
            </div>
          </article>;
        }) : <p className="portal-message-placeholder">هنوز پشتیبانی ثبت نشده است.</p>}
      </div>

      <div>
        <form className="doctor-create" onSubmit={createSupport}>
          <h3>افزودن پشتیبان</h3>
          <div className="doctor-create-grid">
            <label>
              نام
              <input
                name="firstName"
                required
                maxLength={60}
                autoComplete="off"
              />
            </label>
            <label>
              نام خانوادگی
              <input
                name="lastName"
                required
                maxLength={80}
                autoComplete="off"
              />
            </label>
            <label>
              شماره موبایل
              <input
                name="phone"
                required
                inputMode="tel"
                dir="ltr"
                placeholder="09xxxxxxxxx"
                autoComplete="off"
              />
            </label>
            <label>
              کد کارمندی
              <input
                name="employeeCode"
                required
                maxLength={20}
                autoComplete="off"
              />
            </label>
          </div>
          {error ? (
            <p className="review-error" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="doctor-create-notice" role="status">
              {notice}
            </p>
          ) : null}
          <footer>
            <button type="submit" disabled={saving}>
              {saving ? "در حال ذخیره…" : "ساخت حساب پشتیبان"}
            </button>
          </footer>
        </form>
      </div>
    </section>
  );
}
