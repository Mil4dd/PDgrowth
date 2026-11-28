import { redirect } from "next/navigation";
import { CaseDoctorAssign } from "@/components/admin/case-doctor-assign";
import { CaseReviewCard, type DoctorOption } from "@/components/admin/case-review-card";
import { DoctorCreateForm } from "@/components/admin/doctor-create-form";
import { getCurrentUser } from "@/lib/auth";
import { toLatinDigits } from "@/lib/case-doctor";
import { db } from "@/lib/db";

const statusLabels: Record<string, string> = { ACTIVE: "فعال", WAITING_FOR_GUARDIAN: "منتظر والد", WAITING_FOR_DOCTOR: "منتظر پزشک", FOLLOW_UP: "نیازمند پیگیری", CLOSED: "بسته‌شده" };
function faDate(value: Date) { return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric" }).format(value); }

export default async function AdminPanelPage() {
  const admin = await getCurrentUser();
  if (!admin) redirect("/login");
  if (admin.role !== "ADMIN") redirect(`/panel/${admin.role.toLowerCase()}`);
  const [cases, supports, activeCases, doctors] = await Promise.all([
    db.patientCase.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { createdAt: "asc" }, include: { child: { include: { guardians: { where: { isPrimary: true }, include: { guardian: { include: { user: true } } } } } } } }),
    db.user.findMany({ where: { role: "SUPPORT", status: "ACTIVE", supportProfile: { isNot: null } }, orderBy: { firstName: "asc" }, include: { supportProfile: true } }),
    db.patientCase.findMany({
      where: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } },
      orderBy: { startedAt: "desc" },
      select: {
        id: true, caseNumber: true, status: true, referringDoctorName: true, referringDoctorMedicalCode: true,
        child: { select: { firstName: true, lastName: true } },
        doctors: { where: { status: "ACTIVE", isPrimary: true }, select: { doctor: { select: { id: true, firstName: true, lastName: true } } } },
        supporters: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, select: { support: { select: { firstName: true, lastName: true } } } },
      },
    }),
    db.user.findMany({
      where: { role: "DOCTOR", status: "ACTIVE", deletedAt: null, doctorProfile: { is: { isVerified: true } } },
      orderBy: { lastName: "asc" },
      select: { id: true, firstName: true, lastName: true, phoneVerifiedAt: true, doctorProfile: { select: { medicalCode: true, specialty: true } }, _count: { select: { doctorCases: { where: { status: "ACTIVE" } } } } },
    }),
  ]);
  const supportOptions = supports.map((support) => ({ id: support.id, name: `${support.firstName} ${support.lastName}`, employeeCode: support.supportProfile!.employeeCode }));
  const doctorOptions: DoctorOption[] = doctors.map((doctor) => ({ id: doctor.id, name: `${doctor.firstName} ${doctor.lastName}`, medicalCode: doctor.doctorProfile!.medicalCode, specialty: doctor.doctorProfile!.specialty }));
  const suggestDoctor = (code: string | null) => code ? doctorOptions.find((doctor) => doctor.medicalCode === toLatinDigits(code).trim())?.id ?? null : null;
  const withoutDoctor = activeCases.filter((item) => !item.doctors.length).length;

  return <main className="admin-page">
    <aside className="admin-rail"><span className="admin-wordmark">PDgrowth</span><nav><a className="active" href="#review">بررسی پرونده‌ها <b>{cases.length}</b></a><a href="#active">پرونده‌های فعال <b>{activeCases.length}</b></a><a href="#doctors">پزشکان <b>{doctors.length}</b></a></nav><div className="admin-profile"><span>{admin.firstName.slice(0, 1)}</span><div><strong>{admin.firstName} {admin.lastName}</strong><small>مدیر سامانه</small></div></div></aside>
    <div className="admin-content">
      <section id="review">
        <header className="admin-heading"><div><span>صف بررسی</span><h1>پرونده‌های جدید</h1><p>اطلاعات را بررسی کنید و مسئول پیگیری را مشخص کنید.</p></div><strong>{cases.length} پرونده منتظر تصمیم</strong></header>
        <div className="review-list">{cases.length ? cases.map((patientCase) => { const guardian = patientCase.child.guardians[0]?.guardian.user; return <CaseReviewCard key={patientCase.id} caseId={patientCase.id} caseNumber={patientCase.caseNumber} childName={`${patientCase.child.firstName} ${patientCase.child.lastName}`} childNationalIdLast4={patientCase.child.nationalIdLast4} guardianName={guardian ? `${guardian.firstName} ${guardian.lastName}` : "—"} guardianPhone={guardian?.phone ?? "—"} doctorName={patientCase.referringDoctorName ?? "—"} doctorMedicalCode={patientCase.referringDoctorMedicalCode} createdAt={faDate(patientCase.createdAt)} supports={supportOptions} doctors={doctorOptions} suggestedDoctorId={suggestDoctor(patientCase.referringDoctorMedicalCode)} /> }) : <div className="review-empty"><strong>پرونده‌ای در انتظار بررسی نیست</strong><p>پرونده‌های جدید پس از تکمیل ثبت‌نام والد در این بخش نمایش داده می‌شوند.</p></div>}</div>
      </section>

      <section id="active" className="admin-section">
        <header className="admin-heading"><div><span>پرونده‌های در جریان</span><h2>پزشک هر پرونده</h2><p>پزشک فقط پرونده‌هایی را می‌بیند که اینجا به او تخصیص داده شده‌اند.</p></div>{withoutDoctor ? <strong>{withoutDoctor} پرونده بدون پزشک</strong> : null}</header>
        <div className="active-case-list">{activeCases.length ? activeCases.map((item) => { const current = item.doctors[0]?.doctor; return <article className="active-case-row" key={item.id}>
          <div><span>{item.caseNumber} · {statusLabels[item.status] ?? item.status}</span><h3>{item.child.firstName} {item.child.lastName}</h3><small>پشتیبان: {item.supporters.map((row) => `${row.support.firstName} ${row.support.lastName}`).join("، ") || "—"}</small></div>
          <div><span>معرفی والد</span><p>{item.referringDoctorName ?? "—"}</p><small>{item.referringDoctorMedicalCode ? `نظام پزشکی ${item.referringDoctorMedicalCode}` : "بدون کد"}</small></div>
          <div><span>پزشک فعلی</span><p className={current ? undefined : "missing"}>{current ? `${current.firstName} ${current.lastName}` : "تعیین نشده"}</p></div>
          <CaseDoctorAssign caseId={item.id} currentDoctorId={current?.id ?? null} suggestedDoctorId={suggestDoctor(item.referringDoctorMedicalCode)} doctors={doctorOptions} />
        </article>; }) : <div className="review-empty"><strong>پرونده فعالی وجود ندارد</strong></div>}</div>
      </section>

      <section id="doctors" className="admin-section">
        <header className="admin-heading"><div><span>پزشکان تأییدشده</span><h2>پزشکان</h2><p>حساب پزشک توسط ادمین ساخته و تأیید می‌شود؛ ورود پزشک با شماره موبایل و کد یک‌بارمصرف است.</p></div></header>
        <div className="doctor-admin-grid">
          <div className="doctor-list">{doctors.length ? doctors.map((doctor) => <article key={doctor.id}><div className="case-avatar">{doctor.firstName.slice(0, 1)}</div><div><strong>{doctor.firstName} {doctor.lastName}</strong><small>{doctor.doctorProfile!.specialty ?? "بدون تخصص ثبت‌شده"} · نظام پزشکی {doctor.doctorProfile!.medicalCode}</small></div><span>{doctor._count.doctorCases} پرونده{doctor.phoneVerifiedAt ? "" : " · هنوز وارد نشده"}</span></article>) : <div className="review-empty"><strong>هنوز پزشکی ثبت نشده است</strong></div>}</div>
          <DoctorCreateForm />
        </div>
      </section>
    </div>
  </main>;
}
