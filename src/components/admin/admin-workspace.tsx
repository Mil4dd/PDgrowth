"use client";

import { CaseDoctorAssign } from "@/components/admin/case-doctor-assign";
import { CaseReviewCard, type DoctorOption } from "@/components/admin/case-review-card";
import { AdminCaseManagement } from "@/components/admin/admin-case-management";
import { DoctorCreateForm } from "@/components/admin/doctor-create-form";
import { AdminAuditLog } from "@/components/admin/admin-audit-log";
import { AdminSupportManagement } from "@/components/admin/admin-support-management";
import { PrivacyNote } from "@/components/portal/portal-shell";

export type Section = "review" | "active" | "cases" | "doctors" | "support" | "audit";

type PendingCase = {
  id: string;
  caseNumber: string;
  createdAt: Date;
  child: { firstName: string; lastName: string; nationalIdLast4: string; guardians: { guardian: { user: { firstName: string; lastName: string; phone: string } } }[] };
  referringDoctorName: string | null;
  referringDoctorMedicalCode: string | null;
};

type ActiveCase = {
  id: string;
  caseNumber: string;
  status: string;
  referringDoctorName: string | null;
  referringDoctorMedicalCode: string | null;
  child: { firstName: string; lastName: string };
  doctors: { doctor: { id: string; firstName: string; lastName: string } }[];
  supporters: { support: { firstName: string; lastName: string } }[];
};

type AllCase = {
  id: string;
  caseNumber: string;
  status: "PENDING_REVIEW" | "ACTIVE" | "WAITING_FOR_GUARDIAN" | "WAITING_FOR_DOCTOR" | "FOLLOW_UP" | "CLOSED" | "ARCHIVED";
  createdAt: Date;
  startedAt: Date | null;
  closedAt: Date | null;
  referringDoctorName: string | null;
  referringDoctorMedicalCode: string | null;
  child: { firstName: string; lastName: string; nationalIdLast4: string; guardians: { guardian: { user: { firstName: string; lastName: string; phone: string } } }[] };
  doctors: { doctor: { id: string; firstName: string; lastName: string } }[];
  supporters: { support: { id: string; firstName: string; lastName: string } }[];
  activities: { id: string; createdAt: Date; author: { firstName: string; lastName: string }; outcome: string; publicSummary: string | null }[];
};

type Doctor = {
  id: string;
  firstName: string;
  lastName: string;
  phoneVerifiedAt: Date | null;
  doctorProfile: { medicalCode: string; specialty: string | null } | null;
  _count: { doctorCases: number };
};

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

const faDate = (value: Date) => new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric" }).format(value);
const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر پزشک", FOLLOW_UP: "نیازمند پیگیری", CLOSED: "بسته‌شده" };
const toLatinDigits = (value: string) => value.replace(/[۰-۹]/g, (char) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(char))).replace(/[٠-٩]/g, (char) => String("٠١٢٣٤٥٦٧٨٩".indexOf(char)));

export function AdminWorkspace({
  pendingCases, activeCases, allCases, doctors, supports, supportOptions, doctorOptions, doctorsByMedicalCode, currentSection
}: {
  pendingCases: PendingCase[];
  activeCases: ActiveCase[];
  allCases?: AllCase[];
  doctors: Doctor[];
  supports?: SupportWithCases[];
  supportOptions: { id: string; name: string; employeeCode: string }[];
  doctorOptions: DoctorOption[];
  doctorsByMedicalCode: Record<string, string>;
  currentSection?: Section;
}) {
  const suggestDoctor = (code: string | null) => code ? doctorsByMedicalCode[toLatinDigits(code).trim()] ?? null : null;
  const section = currentSection ?? "review";
  const withoutDoctor = activeCases.filter((item) => !item.doctors.length).length;

  if (section === "active") {
    return <section className="pt-card">
      <div className="pt-cardhead"><div><h2>پزشک هر پرونده</h2><span className="pt-sub">پزشک فقط پرونده‌های متصل به او را می‌بیند</span></div>{withoutDoctor ? <strong style={{ color: "#b65e4a" }}>{withoutDoctor} پرونده بدون پزشک</strong> : null}</div>
      {activeCases.length ? <div style={{ display: "grid", gap: "10px" }}>
        {activeCases.map((item) => {
          const current = item.doctors[0]?.doctor;
          return <article style={{ padding: "12px", border: "1px solid #e5eeea", borderRadius: "12px" }} key={item.id}>
            <div style={{ marginBottom: "10px" }}>
              <small style={{ color: "#718685", fontSize: "9px" }}>{item.caseNumber} · {statusLabels[item.status] ?? item.status}</small>
              <b style={{ display: "block", fontSize: "11px", marginBottom: "2px" }}>{item.child.firstName} {item.child.lastName}</b>
              <small style={{ fontSize: "9px", color: "#718685" }}>پشتیبان: {item.supporters.map((row: { support: { firstName: string; lastName: string } }) => `${row.support.firstName} ${row.support.lastName}`).join("، ") || "—"}</small>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "9px", marginBottom: "10px" }}>
              <div><span style={{ fontWeight: 600, color: "#288579" }}>معرفی والد</span><p>{item.referringDoctorName ?? "—"}</p><small style={{ color: "#718685" }}>{item.referringDoctorMedicalCode ? `نظام پزشکی ${item.referringDoctorMedicalCode}` : "بدون کد"}</small></div>
              <div><span style={{ fontWeight: 600, color: "#288579" }}>پزشک فعلی</span><p style={{ color: current ? "#344f52" : "#b65e4a" }}>{current ? `${current.firstName} ${current.lastName}` : "تعیین نشده"}</p></div>
            </div>
            <CaseDoctorAssign caseId={item.id} currentDoctorId={current?.id ?? null} suggestedDoctorId={suggestDoctor(item.referringDoctorMedicalCode)} doctors={doctorOptions} />
          </article>;
        })}
      </div> : <div className="pt-empty"><strong>پرونده فعالی وجود ندارد</strong></div>}
    </section>;
  }

  if (section === "doctors") {
    return <section className="pt-card">
      <div className="pt-cardhead"><div><h2>پزشکان</h2><span className="pt-sub">حساب پزشک توسط ادمین ساخته و تأیید می‌شود</span></div></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
        <div style={{ display: "grid", gap: "8px" }}>
          {doctors.length ? doctors.map((doctor) => <article style={{ padding: "10px", border: "1px solid #e5eeea", borderRadius: "12px", display: "flex", alignItems: "center", gap: "10px" }} key={doctor.id}>
            <div style={{ width: "32px", height: "32px", display: "grid", placeItems: "center", borderRadius: "10px", background: "#f5e9d6", fontWeight: 700, flexShrink: 0 }}>{doctor.firstName.slice(0, 1)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block", fontSize: "10px" }}>{doctor.firstName} {doctor.lastName}</b>
              <small style={{ color: "#718685", fontSize: "9px" }}>{doctor.doctorProfile?.specialty ?? "بدون تخصص ثبت‌شده"} · نظام پزشکی {doctor.doctorProfile?.medicalCode}</small>
            </div>
            <div style={{ textAlign: "left", fontSize: "9px", color: "#718685" }}>
              {doctor._count.doctorCases} پرونده{doctor.phoneVerifiedAt ? "" : " · هنوز وارد نشده"}
            </div>
          </article>) : <div className="pt-empty"><strong>هنوز پزشکی ثبت نشده است</strong></div>}
        </div>
        <DoctorCreateForm />
      </div>
    </section>;
  }

  if (section === "cases" && allCases) {
    return <AdminCaseManagement allCases={allCases} supportOptions={supportOptions} doctorOptions={doctorOptions} />;
  }

  if (section === "support" && supports) {
    return <AdminSupportManagement supports={supports} supportsByEmployeeCode={Object.fromEntries(supports.map((s) => [s.supportProfile?.employeeCode || "", s.id]))} />;
  }

  if (section === "audit") {
    return <AdminAuditLog />;
  }

  return <section className="pt-card">
    <div className="pt-cardhead"><div><h2>صف بررسی</h2><span className="pt-sub">اطلاعات را بررسی کنید و مسئول پیگیری را مشخص کنید</span></div><strong style={{ color: "#b65e4a" }}>{pendingCases.length} پرونده منتظر تصمیم</strong></div>
    {pendingCases.length ? <div style={{ display: "grid", gap: "10px" }}>
      {pendingCases.map((patientCase) => {
        const guardian = patientCase.child.guardians[0]?.guardian.user;
        return <CaseReviewCard key={patientCase.id} caseId={patientCase.id} caseNumber={patientCase.caseNumber} childName={`${patientCase.child.firstName} ${patientCase.child.lastName}`} childNationalIdLast4={patientCase.child.nationalIdLast4} guardianName={guardian ? `${guardian.firstName} ${guardian.lastName}` : "—"} guardianPhone={guardian?.phone ?? "—"} doctorName={patientCase.referringDoctorName ?? "—"} doctorMedicalCode={patientCase.referringDoctorMedicalCode} createdAt={faDate(patientCase.createdAt)} supports={supportOptions} doctors={doctorOptions} suggestedDoctorId={suggestDoctor(patientCase.referringDoctorMedicalCode)} />;
      })}
    </div> : <div className="pt-empty"><strong>پرونده‌ای در انتظار بررسی نیست</strong><p>پرونده‌های جدید پس از تکمیل ثبت‌نام والد در این بخش نمایش داده می‌شوند.</p></div>}
    <PrivacyNote title="حریم خصوصی داده‌ها">اطلاعات والد و بیمار از این پنل فقط برای مدیر قابل دسترس است و با احتیاط محفوظ می‌شود.</PrivacyNote>
  </section>;
}
