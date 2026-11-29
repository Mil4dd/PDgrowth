"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { DoctorOption } from "@/components/admin/case-review-card";
import { CaseAssignmentHistory } from "@/components/admin/case-assignment-history";

type Support = { id: string; name: string; employeeCode: string };
type CaseStatusType = "PENDING_REVIEW" | "ACTIVE" | "WAITING_FOR_GUARDIAN" | "WAITING_FOR_DOCTOR" | "FOLLOW_UP" | "CLOSED" | "ARCHIVED";

type CaseRow = {
  id: string;
  caseNumber: string;
  status: CaseStatusType;
  createdAt: Date;
  startedAt: Date | null;
  closedAt: Date | null;
  child: { firstName: string; lastName: string; nationalIdLast4: string; guardians: { guardian: { user: { firstName: string; lastName: string; phone: string } } }[] };
  referringDoctorName: string | null;
  referringDoctorMedicalCode: string | null;
  doctors: { canViewPreviousVisits: boolean; doctor: { id: string; firstName: string; lastName: string } }[];
  supporters: { support: { id: string; firstName: string; lastName: string } }[];
  activities: { id: string; createdAt: Date; author: { firstName: string; lastName: string }; outcome: string; publicSummary: string | null }[];
};

type CaseDetailModalData = CaseRow & { availableDoctors: DoctorOption[]; availableSupports: Support[] };

const statusLabels: Record<CaseStatusType, string> = {
  PENDING_REVIEW: "در انتظار بررسی",
  ACTIVE: "فعال",
  WAITING_FOR_GUARDIAN: "منتظر والد",
  WAITING_FOR_DOCTOR: "منتظر پزشک",
  FOLLOW_UP: "نیازمند پیگیری",
  CLOSED: "بسته‌شده",
  ARCHIVED: "بایگانی‌شده",
};

const statusColors: Record<CaseStatusType, string> = {
  PENDING_REVIEW: "#f3c867",
  ACTIVE: "#4eaa76",
  WAITING_FOR_GUARDIAN: "#e77f63",
  WAITING_FOR_DOCTOR: "#24566a",
  FOLLOW_UP: "#6088b5",
  CLOSED: "#288579",
  ARCHIVED: "#718685",
};

const faDate = (value: Date | null) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
};

export function AdminCaseManagement({
  allCases,
  supportOptions,
  doctorOptions,
}: {
  allCases: CaseRow[];
  supportOptions: Support[];
  doctorOptions: DoctorOption[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CaseStatusType | "">("");
  const [assignmentFilter, setAssignmentFilter] = useState<"all" | "unassigned_doctor" | "unassigned_support">("all");
  const [selectedDetail, setSelectedDetail] = useState<CaseDetailModalData | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const router = useRouter();

  const filteredCases = useMemo(() => {
    return allCases.filter((c) => {
      const matchesSearch =
        c.caseNumber.includes(searchQuery) ||
        c.child.firstName.includes(searchQuery) ||
        c.child.lastName.includes(searchQuery) ||
        c.child.guardians.some((g) => g.guardian.user.firstName.includes(searchQuery) || g.guardian.user.lastName.includes(searchQuery));

      const matchesStatus = !statusFilter || c.status === statusFilter;

      const matchesAssignment =
        assignmentFilter === "all" ||
        (assignmentFilter === "unassigned_doctor" && !c.doctors.length) ||
        (assignmentFilter === "unassigned_support" && !c.supporters.length);

      return matchesSearch && matchesStatus && matchesAssignment;
    });
  }, [allCases, searchQuery, statusFilter, assignmentFilter]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredCases.map((c) => c.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (caseId: string, checked: boolean) => {
    const newIds = new Set(selectedIds);
    if (checked) {
      newIds.add(caseId);
    } else {
      newIds.delete(caseId);
    }
    setSelectedIds(newIds);
  };

  const openDetail = (caseRow: CaseRow) => {
    setSelectedDetail({ ...caseRow, availableDoctors: doctorOptions, availableSupports: supportOptions });
  };

  const statusOptions: { value: CaseStatusType; label: string }[] = [
    { value: "PENDING_REVIEW", label: statusLabels.PENDING_REVIEW },
    { value: "ACTIVE", label: statusLabels.ACTIVE },
    { value: "WAITING_FOR_GUARDIAN", label: statusLabels.WAITING_FOR_GUARDIAN },
    { value: "WAITING_FOR_DOCTOR", label: statusLabels.WAITING_FOR_DOCTOR },
    { value: "FOLLOW_UP", label: statusLabels.FOLLOW_UP },
    { value: "CLOSED", label: statusLabels.CLOSED },
    { value: "ARCHIVED", label: statusLabels.ARCHIVED },
  ];

  return (
    <section className="pt-card">
      <div className="pt-cardhead">
        <div>
          <h2>مدیریت پرونده‌ها</h2>
          <span className="pt-sub">تمام پرونده‌ها را مشاهده و مدیریت کنید</span>
        </div>
        <strong style={{ color: "#288579" }}>{filteredCases.length} پرونده</strong>
      </div>

      <div className="pt-toolbar">
        <input type="text" className="pt-search" placeholder="جستجو: شماره پرونده، نام کودک، نام والد" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        <div className="pt-filters">
          <button
            className={`pt-filter ${!statusFilter ? "active" : ""}`}
            onClick={() => setStatusFilter("")}
          >
            همه وضعیت‌ها
          </button>
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              className={`pt-filter ${statusFilter === opt.value ? "active" : ""}`}
              onClick={() => setStatusFilter(statusFilter === opt.value ? "" : opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-toolbar" style={{ marginBottom: "16px" }}>
        <div>
          <span style={{ fontSize: "10px", color: "#718685" }}>فیلتر تخصیص:</span>
        </div>
        <div className="pt-filters">
          <button
            className={`pt-filter ${assignmentFilter === "all" ? "active" : ""}`}
            onClick={() => setAssignmentFilter("all")}
          >
            همه موارد
          </button>
          <button
            className={`pt-filter ${assignmentFilter === "unassigned_doctor" ? "active" : ""}`}
            onClick={() => setAssignmentFilter("unassigned_doctor")}
          >
            بدون پزشک
          </button>
          <button
            className={`pt-filter ${assignmentFilter === "unassigned_support" ? "active" : ""}`}
            onClick={() => setAssignmentFilter("unassigned_support")}
          >
            بدون پشتیبان
          </button>
        </div>
      </div>

      {filteredCases.length > 0 ? (
        <div className="pt-tablewrap">
          <table className="pt-table">
            <thead>
              <tr>
                <th style={{ width: "30px" }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.size === filteredCases.length && filteredCases.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                  />
                </th>
                <th>شماره پرونده</th>
                <th>کودک</th>
                <th>والد</th>
                <th>وضعیت</th>
                <th>پزشک</th>
                <th>پشتیبان</th>
                <th>تاریخ ایجاد</th>
                <th style={{ width: "60px" }}>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filteredCases.map((caseRow) => {
                const guardian = caseRow.child.guardians[0]?.guardian.user;
                const doctor = caseRow.doctors[0]?.doctor;
                const supporters = caseRow.supporters.map((s) => `${s.support.firstName} ${s.support.lastName}`).join("، ") || "—";

                return (
                  <tr key={caseRow.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(caseRow.id)}
                        onChange={(e) => handleSelectOne(caseRow.id, e.target.checked)}
                      />
                    </td>
                    <td>
                      <strong>{caseRow.caseNumber}</strong>
                    </td>
                    <td>
                      <div className="pt-patient">
                        <div className="pt-patientpic">{caseRow.child.firstName.slice(0, 1)}</div>
                        <div>
                          <b>{caseRow.child.firstName} {caseRow.child.lastName}</b>
                          <small>••••••{caseRow.child.nationalIdLast4}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>
                        <b style={{ display: "block", fontSize: "10px" }}>{guardian?.firstName} {guardian?.lastName}</b>
                        <small style={{ color: "#718685", fontSize: "9px", direction: "ltr" }}>{guardian?.phone}</small>
                      </div>
                    </td>
                    <td>
                      <span
                        className="pt-badge"
                        style={{
                          backgroundColor: statusColors[caseRow.status] + "22",
                          color: statusColors[caseRow.status],
                          fontWeight: 700,
                        }}
                      >
                        {statusLabels[caseRow.status]}
                      </span>
                    </td>
                    <td>
                      <small>
                        {doctor ? (
                          <span>
                            {doctor.firstName} {doctor.lastName}
                          </span>
                        ) : (
                          <span style={{ color: "#b65e4a", fontWeight: 700 }}>تعیین نشده</span>
                        )}
                      </small>
                    </td>
                    <td>
                      <small>{supporters}</small>
                    </td>
                    <td>
                      <small>{faDate(caseRow.createdAt)}</small>
                    </td>
                    <td>
                      <button className="pt-btn" onClick={() => openDetail(caseRow)}>
                        جزئیات
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="pt-empty">
          <strong>پرونده‌ای برای نمایش وجود ندارد</strong>
        </div>
      )}

      {selectedDetail && (
        <CaseDetailModal
          caseData={selectedDetail}
          onClose={() => setSelectedDetail(null)}
          onRefresh={() => {
            router.refresh();
            setSelectedDetail(null);
          }}
        />
      )}
    </section>
  );
}

function CaseDetailModal({
  caseData,
  onClose,
  onRefresh,
}: {
  caseData: CaseDetailModalData;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const [status, setStatus] = useState(caseData.status);
  const currentDoctor = caseData.doctors[0];
  const currentDoctorId = currentDoctor?.doctor.id ?? "";
  const currentHistoryAccess = currentDoctor?.canViewPreviousVisits ?? false;
  const [selectedDoctor, setSelectedDoctor] = useState(currentDoctorId);
  const [canViewPreviousVisits, setCanViewPreviousVisits] = useState(currentHistoryAccess);
  const [selectedSupporters, setSelectedSupporters] = useState<Set<string>>(new Set(caseData.supporters.map((s) => s.support.id)));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const doctorChanged = Boolean(selectedDoctor) && (selectedDoctor !== currentDoctorId || canViewPreviousVisits !== currentHistoryAccess);
  const hasChanges = status !== caseData.status || doctorChanged ||
    !arraysEqual(Array.from(selectedSupporters).sort(), caseData.supporters.map((s) => s.support.id).sort());

  function arraysEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((v, i) => v === b[i]);
  }

  async function handleSave() {
    setSaving(true);
    setError("");

    try {
      // Update status if changed
      if (status !== caseData.status) {
        const statusRes = await fetch(`/api/admin/cases/${caseData.id}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const statusData = await statusRes.json() as { error?: string };
        if (!statusRes.ok) {
          setSaving(false);
          return setError(statusData.error ?? "خطا در بروزرسانی وضعیت");
        }
      }

      // Update doctor if changed
      if (doctorChanged) {
        const docRes = await fetch(`/api/admin/cases/${caseData.id}/doctor`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ doctorId: selectedDoctor, canViewPreviousVisits }),
        });
        const docData = await docRes.json() as { error?: string };
        if (!docRes.ok) {
          setSaving(false);
          return setError(docData.error ?? "خطا در تخصیص پزشک");
        }
      }

      // Update supporters if changed
      const oldSupporterIds = caseData.supporters.map((s) => s.support.id).sort();
      const newSupporterIds = Array.from(selectedSupporters).sort();
      if (!arraysEqual(newSupporterIds, oldSupporterIds)) {
        const suppRes = await fetch(`/api/admin/cases/${caseData.id}/supporters`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ supporterIds: newSupporterIds }),
        });
        const suppData = await suppRes.json() as { error?: string };
        if (!suppRes.ok) {
          setSaving(false);
          return setError(suppData.error ?? "خطا در تخصیص پشتیبان");
        }
      }

      setSaving(false);
      onRefresh();
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    }
  }

  return (
    <div className="pt-modal" onClick={onClose}>
      <div className="pt-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pt-dialoghead">
          <h2>جزئیات پرونده {caseData.caseNumber}</h2>
          <button className="pt-close" onClick={onClose}>×</button>
        </div>

        <div className="pt-patient-summary">
          <div style={{ width: "40px", height: "40px", display: "grid", placeItems: "center", borderRadius: "12px", backgroundColor: "#f5e9d6", fontWeight: "bold", fontSize: "14px" }}>
            {caseData.child.firstName.slice(0, 1)}
          </div>
          <div>
            <b>{caseData.child.firstName} {caseData.child.lastName}</b>
            <small>••••••{caseData.child.nationalIdLast4}</small>
          </div>
        </div>

        <div style={{ marginBottom: "16px", fontSize: "10px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "12px" }}>
            <div>
              <span style={{ fontWeight: 700, color: "#288579", display: "block", marginBottom: "4px" }}>والد/سرپرست</span>
              <div style={{ padding: "8px", backgroundColor: "#f7faf7", borderRadius: "8px" }}>
                <b style={{ display: "block", fontSize: "10px" }}>
                  {caseData.child.guardians[0]?.guardian.user.firstName} {caseData.child.guardians[0]?.guardian.user.lastName}
                </b>
                <small style={{ color: "#718685", display: "block", fontSize: "9px", direction: "ltr" }}>
                  {caseData.child.guardians[0]?.guardian.user.phone}
                </small>
              </div>
            </div>
            <div>
              <span style={{ fontWeight: 700, color: "#288579", display: "block", marginBottom: "4px" }}>پزشک معرفی‌کننده</span>
              <div style={{ padding: "8px", backgroundColor: "#f7faf7", borderRadius: "8px" }}>
                <b style={{ display: "block", fontSize: "10px" }}>
                  {caseData.referringDoctorName ?? "—"}
                </b>
                <small style={{ color: "#718685", display: "block", fontSize: "9px" }}>
                  {caseData.referringDoctorMedicalCode ? `نظام پزشکی ${caseData.referringDoctorMedicalCode}` : "بدون کد"}
                </small>
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "8px", fontWeight: 700, color: "#526b6b", fontSize: "10px" }}>
            وضعیت پرونده
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CaseStatusType)}
            style={{
              width: "100%",
              padding: "9px",
              border: "1px solid #e5eeea",
              borderRadius: "10px",
              fontSize: "10px",
              outline: "0",
            }}
          >
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "8px", fontWeight: 700, color: "#526b6b", fontSize: "10px" }}>
            پزشک
          </label>
          <select
            value={selectedDoctor}
            onChange={(event) => { setSelectedDoctor(event.target.value); setCanViewPreviousVisits(event.target.value === currentDoctorId && currentHistoryAccess); }}
            style={{
              width: "100%",
              padding: "9px",
              border: "1px solid #e5eeea",
              borderRadius: "10px",
              fontSize: "10px",
              outline: "0",
            }}
          >
            <option value="">تخصیص پزشک…</option>
            {caseData.availableDoctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} · {doc.medicalCode}
              </option>
            ))}
          </select>
          <label className="visit-access-check"><input type="checkbox" checked={canViewPreviousVisits} disabled={saving || !selectedDoctor} onChange={(event) => setCanViewPreviousVisits(event.target.checked)} /> اجازهٔ مشاهدهٔ ویزیت‌های قبلی</label>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <label style={{ display: "block", marginBottom: "8px", fontWeight: 700, color: "#526b6b", fontSize: "10px" }}>
            پشتیبان‌های پرونده
          </label>
          <div style={{ display: "grid", gap: "6px" }}>
            {caseData.availableSupports.map((support) => (
              <label key={support.id} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "10px", padding: "6px 8px", backgroundColor: "#f7faf7", borderRadius: "8px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={selectedSupporters.has(support.id)}
                  onChange={(e) => {
                    const newIds = new Set(selectedSupporters);
                    if (e.target.checked) {
                      newIds.add(support.id);
                    } else {
                      newIds.delete(support.id);
                    }
                    setSelectedSupporters(newIds);
                  }}
                />
                <span>
                  <b>{support.name}</b>
                  <small style={{ display: "block", color: "#718685" }}>{support.employeeCode}</small>
                </span>
              </label>
            ))}
          </div>
        </div>

        <CaseAssignmentHistory caseId={caseData.id} />

        {caseData.activities.length > 0 && (
          <details className="pt-history">
            <summary>تاریخ اقدامات ({caseData.activities.length})</summary>
            <ol>
              {caseData.activities.slice(0, 5).map((activity) => (
                <li key={activity.id}>
                  <b>{activity.outcome}</b>
                  <small>{activity.author.firstName} {activity.author.lastName}</small>
                  <small style={{ color: "#718685" }}>{faDate(activity.createdAt)}</small>
                  {activity.publicSummary && <p>{activity.publicSummary}</p>}
                </li>
              ))}
            </ol>
          </details>
        )}

        {error && (
          <div className="pt-form-error" role="alert">
            {error}
          </div>
        )}

        <div className="pt-dialog-actions">
          <button className="pt-save" onClick={handleSave} disabled={saving || !hasChanges}>
            {saving ? "در حال ذخیره…" : "ذخیره تغییرات"}
          </button>
          <button className="pt-cancel" onClick={onClose} disabled={saving}>
            بازگشت
          </button>
        </div>
      </div>
    </div>
  );
}
