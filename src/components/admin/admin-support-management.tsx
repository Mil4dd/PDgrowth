"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Support = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  status: string;
  supportProfile: { employeeCode: string } | null;
  _count: { supportCases: number };
};

type SupportCase = {
  id: string;
  caseNumber: string;
  status: string;
  child: { firstName: string; lastName: string };
};

type SupportWithCases = Support & { cases: SupportCase[] };

export function AdminSupportManagement({
  supports,
  supportsByEmployeeCode,
}: {
  supports: SupportWithCases[];
  supportsByEmployeeCode: Record<string, string>;
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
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

  async function reassignCase(caseId: string, fromSupportId: string, toSupportId: string) {
    setSaving(true);
    setError("");

    const response = await fetch(`/api/admin/cases/${caseId}/support`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromSupportId, toSupportId }),
    });
    const result = (await response.json()) as { error?: string };
    setSaving(false);

    if (!response.ok) return setError(result.error ?? "انتقال پرونده انجام نشد.");
    router.refresh();
  }

  return (
    <section className="pt-card">
      <div className="pt-cardhead">
        <div>
          <h2>تیم پشتیبانی</h2>
          <span className="pt-sub">مدیریت اعضای تیم پشتیبانی و تخصیص پرونده‌ها</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
        <div style={{ display: "grid", gap: "8px" }}>
          {supports.length ? (
            supports.map((support) => (
              <article
                key={support.id}
                style={{
                  padding: "10px",
                  border: "1px solid #e5eeea",
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    display: "grid",
                    placeItems: "center",
                    borderRadius: "10px",
                    background: "#e8f1f7",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {support.firstName.slice(0, 1)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: "10px" }}>
                    {support.firstName} {support.lastName}
                  </b>
                  <small style={{ color: "#718685", fontSize: "9px" }}>
                    کد کارمندی {support.supportProfile?.employeeCode || "—"} · شماره {support.phone}
                  </small>
                </div>
                <div style={{ textAlign: "left", fontSize: "9px", color: "#718685" }}>
                  {support._count.supportCases} پرونده
                </div>
                <button
                  onClick={() =>
                    setExpandedId(expandedId === support.id ? null : support.id)
                  }
                  style={{
                    padding: "4px 8px",
                    border: "1px solid #e5eeea",
                    borderRadius: "6px",
                    background: "#fff",
                    cursor: "pointer",
                    fontSize: "9px",
                  }}
                >
                  {expandedId === support.id ? "بستن" : "باز"}
                </button>
                <button
                  onClick={() => changeStatus(support.id, support.status)}
                  disabled={saving}
                  style={{
                    padding: "4px 8px",
                    border: "1px solid #e5eeea",
                    borderRadius: "6px",
                    background:
                      support.status === "ACTIVE" ? "#ffebe6" : "#e7f6eb",
                    color: support.status === "ACTIVE" ? "#b65e4a" : "#398158",
                    cursor: "pointer",
                    fontSize: "9px",
                    fontWeight: 600,
                  }}
                >
                  {support.status === "ACTIVE" ? "معلق کردن" : "فعال کردن"}
                </button>
              </article>
            ))
          ) : (
            <div className="pt-empty">
              <strong>هنوز پشتیبانی ثبت نشده است</strong>
            </div>
          )}
        </div>

        {/* Expanded view for cases */}
        {expandedId && (
          <div
            style={{
              padding: "12px",
              border: "1px solid #e5eeea",
              borderRadius: "12px",
              background: "#f7fbf7",
            }}
          >
            {supports
              .find((s) => s.id === expandedId)
              ?.cases.map((caseItem) => (
                <div
                  key={caseItem.id}
                  style={{
                    padding: "8px",
                    marginBottom: "8px",
                    border: "1px solid #e5eeea",
                    borderRadius: "8px",
                    background: "#fff",
                    fontSize: "9px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <b style={{ display: "block" }}>
                      {caseItem.child.firstName} {caseItem.child.lastName}
                    </b>
                    <small style={{ color: "#718685" }}>
                      {caseItem.caseNumber}
                    </small>
                  </div>
                  <small style={{ color: "#718685" }}>{caseItem.status}</small>
                </div>
              ))}
            {!supports.find((s) => s.id === expandedId)?.cases.length && (
              <small style={{ color: "#718685", display: "block" }}>
                هنوز پروندهٔ فعالی برای این پشتیبان ثبت نشده است
              </small>
            )}
          </div>
        )}

        {/* Create form */}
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
