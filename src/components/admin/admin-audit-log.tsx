"use client";

import { PersianDatePicker } from "@/components/portal/persian-date-picker";
import { ACTION_TYPES, ROLE_LABELS, faDate, formatAction, getEntityLabel } from "@/lib/audit-log-format";

import { useCallback, useEffect, useRef, useState } from "react";

type AuditEntry = {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
};

type PaginationInfo = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function AdminAuditLog() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const pendingLogs = useRef<AbortController | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateReset, setDateReset] = useState(0);
  const [actionType, setActionType] = useState("ALL");
  const [userRole, setUserRole] = useState("ALL");
  const [search, setSearch] = useState("");

  // Get unique action types from the data
  const actionTypes = ["ALL", ...Object.keys(ACTION_TYPES).sort()];

  const fetchLogs = useCallback(async (page: number) => {
    pendingLogs.current?.abort();
    const controller = new AbortController();
    pendingLogs.current = controller;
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

      const response = await fetch(`/api/admin/audit-logs?${params}`, { signal: controller.signal });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(result?.error ?? "خرابی در بارگذاری گزارش");
      }

      const data = await response.json();
      if (controller.signal.aborted) return;
      setLogs(data.logs);
      setPagination(data.pagination);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "خرابی نامشخص");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [startDate, endDate, actionType, userRole, search, pagination.limit]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void fetchLogs(1); });
    return () => { active = false; pendingLogs.current?.abort(); };
  }, [fetchLogs]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        format: "csv",
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
        ...(actionType !== "ALL" && { actionType }),
        ...(userRole !== "ALL" && { userRole }),
        ...(search && { search }),
      });

      const response = await fetch(`/api/admin/audit-logs?${params}`);
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(result?.error ?? "دریافت خروجی CSV انجام نشد.");
      }

      const blob = await response.blob();
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = "audit-logs.csv";
      link.hidden = true;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "دریافت خروجی CSV انجام نشد.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="pt-card">
      <div className="pt-cardhead">
        <div>
          <h2>گزارش فعالیت‌ها</h2>
          <span className="pt-sub">تمام عملیات و فعالیت‌های سامانه در این بخش ثبت می‌شود</span>
        </div>
        <button type="button" className="pt-btn" onClick={handleExport} disabled={exporting}>
          {exporting ? "در حال آماده‌سازی…" : "خروجی CSV"}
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
          maxLength={100}
        />
        <div className="pt-filters pt-audit-filters">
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
              fontSize: ".8125rem",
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
              fontSize: ".8125rem",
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

          <PersianDatePicker key={`start-${dateReset}`} label="از تاریخ" onChange={setStartDate} />
          <PersianDatePicker key={`end-${dateReset}`} label="تا تاریخ" onChange={setEndDate} />

          {(search || startDate || endDate || actionType !== "ALL" || userRole !== "ALL") && (
            <button
              className="pt-filter"
              onClick={() => {
                setSearch("");
                setStartDate("");
                setEndDate("");
                setDateReset((current) => current + 1);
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
