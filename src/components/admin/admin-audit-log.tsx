"use client";

import { useState, useEffect } from "react";

type AuditEntry = {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: any;
  createdAt: string;
};

type PaginationInfo = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const ACTION_TYPES: Record<string, string> = {
  AUTH_SIGNED_IN: "ورود به سامانه",
  AUTH_SIGNED_OUT: "خروج از سامانه",
  CASE_CREATED: "پرونده ایجاد شد",
  CASE_STATUS_CHANGED: "وضعیت پرونده تغییر یافت",
  CASE_DOCTOR_ASSIGNED: "پزشک به پرونده تعیین شد",
  CASE_SUPPORT_ASSIGNED: "پشتیبان به پرونده تعیین شد",
  DOCTOR_CREATED: "پزشک ایجاد شد",
  USER_CREATED: "کاربر ایجاد شد",
  USER_STATUS_CHANGED: "وضعیت کاربر تغییر یافت",
  MESSAGE_CREATED: "پیام ارسال شد",
  SUPPORT_ASSIGNED: "پشتیبانی تعیین شد",
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدیر",
  SUPPORT: "پشتیبان",
  DOCTOR: "پزشک",
  GUARDIAN: "والد",
  SYSTEM: "سیستم",
};

function faDate(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  const time = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
  return time;
}

function formatAction(action: string): string {
  return ACTION_TYPES[action] || action;
}

function getEntityLabel(entityType: string, entityId: string | null): string {
  if (!entityId) return entityType;
  if (entityType === "PatientCase") return `پرونده ${entityId.slice(0, 8)}`;
  if (entityType === "User") return `کاربر ${entityId.slice(0, 8)}`;
  if (entityType === "CaseDoctor") return `تعیین پزشک`;
  if (entityType === "CaseSupport") return `تعیین پشتیبان`;
  return `${entityType} ${entityId.slice(0, 8)}`;
}

export function AdminAuditLog() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [actionType, setActionType] = useState("ALL");
  const [userRole, setUserRole] = useState("ALL");
  const [search, setSearch] = useState("");

  // Get unique action types from the data
  const actionTypes = ["ALL", ...Object.keys(ACTION_TYPES).sort()];

  const fetchLogs = async (page: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pagination.limit),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
        ...(actionType !== "ALL" && { actionType }),
        ...(userRole !== "ALL" && { userRole }),
        ...(search && { search }),
      });

      const response = await fetch(`/api/admin/audit-logs?${params}`);
      if (!response.ok) throw new Error("خرابی در بارگذاری گزارش");

      const data = await response.json();
      setLogs(data.logs);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خرابی نامشخص");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, [startDate, endDate, actionType, userRole, search, pagination.limit]);

  const handleExport = async () => {
    try {
      const params = new URLSearchParams({
        limit: String(10000),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
        ...(actionType !== "ALL" && { actionType }),
        ...(userRole !== "ALL" && { userRole }),
        ...(search && { search }),
      });

      const response = await fetch(`/api/admin/audit-logs?${params}`);
      if (!response.ok) throw new Error("خرابی در صادرات داده‌ها");

      const data = await response.json();

      // Create CSV
      const headers = ["تاریخ و زمان", "کاربر", "نقش", "عملیات", "منبع", "جزئیات"];
      const rows = data.logs.map((log: AuditEntry) => [
        faDate(log.createdAt),
        log.actorName,
        ROLE_LABELS[log.actorRole] || log.actorRole,
        formatAction(log.action),
        getEntityLabel(log.entityType, log.entityId),
        JSON.stringify(log.metadata || {}),
      ]);

      let csv = headers.join("\t") + "\n";
      rows.forEach((row: string[]) => {
        csv += row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join("\t") + "\n";
      });

      const blob = new Blob([csv], { type: "text/tab-separated-values;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `audit-logs-${new Date().toISOString().split("T")[0]}.tsv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert(err instanceof Error ? err.message : "خرابی در صادرات");
    }
  };

  return (
    <section className="pt-card">
      <div className="pt-cardhead">
        <div>
          <h2>گزارش فعالیت‌ها</h2>
          <span className="pt-sub">تمام عملیات و فعالیت‌های سامانه در این بخش ثبت می‌شود</span>
        </div>
        <button className="pt-btn" onClick={handleExport} disabled={loading}>
          {loading ? "در حال بارگذاری..." : "صادرات"}
        </button>
      </div>

      {/* Filters */}
      <div className="pt-toolbar">
        <input
          type="text"
          className="pt-search"
          placeholder="جستجو بر اساس نام کاربر یا کد پرونده..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="pt-filters">
          <select
            className="pt-filter"
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            style={{
              padding: "5px 10px",
              border: "1px solid var(--pt-line)",
              borderRadius: "24px",
              color: actionType !== "ALL" ? "#288374" : "#64807e",
              background: actionType !== "ALL" ? "#e6f6eb" : "#fff",
              fontSize: "9px",
              cursor: "pointer",
              fontWeight: actionType !== "ALL" ? 700 : 400,
            }}
          >
            <option value="ALL">همه عملیات</option>
            {actionTypes
              .filter((t) => t !== "ALL")
              .map((type) => (
                <option key={type} value={type}>
                  {formatAction(type)}
                </option>
              ))}
          </select>

          <select
            className="pt-filter"
            value={userRole}
            onChange={(e) => setUserRole(e.target.value)}
            style={{
              padding: "5px 10px",
              border: "1px solid var(--pt-line)",
              borderRadius: "24px",
              color: userRole !== "ALL" ? "#288374" : "#64807e",
              background: userRole !== "ALL" ? "#e6f6eb" : "#fff",
              fontSize: "9px",
              cursor: "pointer",
              fontWeight: userRole !== "ALL" ? 700 : 400,
            }}
          >
            <option value="ALL">همه نقش‌ها</option>
            <option value="ADMIN">مدیر</option>
            <option value="SUPPORT">پشتیبان</option>
            <option value="DOCTOR">پزشک</option>
            <option value="GUARDIAN">والد</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{
              padding: "5px 10px",
              border: "1px solid var(--pt-line)",
              borderRadius: "24px",
              color: startDate ? "#288374" : "#64807e",
              background: startDate ? "#e6f6eb" : "#fff",
              fontSize: "9px",
              cursor: "pointer",
            }}
            title="از تاریخ"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{
              padding: "5px 10px",
              border: "1px solid var(--pt-line)",
              borderRadius: "24px",
              color: endDate ? "#288374" : "#64807e",
              background: endDate ? "#e6f6eb" : "#fff",
              fontSize: "9px",
              cursor: "pointer",
            }}
            title="تا تاریخ"
          />

          {(search || startDate || endDate || actionType !== "ALL" || userRole !== "ALL") && (
            <button
              className="pt-filter"
              onClick={() => {
                setSearch("");
                setStartDate("");
                setEndDate("");
                setActionType("ALL");
                setUserRole("ALL");
              }}
              style={{
                padding: "5px 10px",
                border: "1px solid #f0d3cb",
                borderRadius: "24px",
                color: "#b65e4a",
                background: "#fff7f4",
                fontSize: "9px",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ padding: "12px", marginBottom: "12px", borderRadius: "9px", color: "#a13535", background: "#fff4f4", fontSize: "10px" }}>
          {error}
        </div>
      )}

      {/* Table */}
      {logs.length > 0 ? (
        <>
          <div className="pt-tablewrap">
            <table className="pt-table">
              <thead>
                <tr>
                  <th>تاریخ و زمان</th>
                  <th>کاربر</th>
                  <th>نقش</th>
                  <th>عملیات</th>
                  <th>منبع</th>
                  <th>جزئیات</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ fontSize: "9px", color: "#718685" }}>{faDate(log.createdAt)}</td>
                    <td>
                      <div className="pt-patient">
                        <div className="pt-patientpic">{log.actorName.slice(0, 1)}</div>
                        <div>
                          <b>{log.actorName}</b>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className="pt-badge"
                        style={{
                          display: "inline-block",
                          padding: "3px 8px",
                          borderRadius: "20px",
                          fontSize: "9px",
                          color: log.actorRole === "ADMIN" ? "#b65e4a" : log.actorRole === "DOCTOR" ? "#537cac" : "#7969a9",
                          background:
                            log.actorRole === "ADMIN" ? "#ffebe6" : log.actorRole === "DOCTOR" ? "#e9f1fb" : "#eeeafd",
                        }}
                      >
                        {ROLE_LABELS[log.actorRole] || log.actorRole}
                      </span>
                    </td>
                    <td>
                      <span style={{ color: "#288579", fontWeight: 700 }}>{formatAction(log.action)}</span>
                    </td>
                    <td style={{ fontSize: "9px", color: "#718685" }}>{getEntityLabel(log.entityType, log.entityId)}</td>
                    <td style={{ fontSize: "9px", color: "#718685", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {log.metadata ? JSON.stringify(log.metadata).slice(0, 100) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="pt-foot">
            <div>
              نمایش {logs.length} از {pagination.total} مورد
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                className="pt-btn"
                onClick={() => fetchLogs(pagination.page - 1)}
                disabled={pagination.page === 1 || loading}
              >
                صفحه قبل
              </button>
              <span style={{ padding: "0 8px", display: "flex", alignItems: "center", fontSize: "9px" }}>
                صفحه {pagination.page} از {pagination.totalPages}
              </span>
              <button
                className="pt-btn"
                onClick={() => fetchLogs(pagination.page + 1)}
                disabled={pagination.page === pagination.totalPages || loading}
              >
                صفحه بعد
              </button>
            </div>
          </div>
        </>
      ) : loading ? (
        <div className="pt-empty">
          <strong>در حال بارگذاری...</strong>
        </div>
      ) : (
        <div className="pt-empty">
          <strong>گزارشی یافت نشد</strong>
          <p>هنوز هیچ فعالیتی ثبت نشده است.</p>
        </div>
      )}
    </section>
  );
}
