import { redirect } from "next/navigation";
import { CaseReviewCard } from "@/components/admin/case-review-card";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

function faDate(value: Date) { return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric" }).format(value); }

export default async function AdminPanelPage() {
  const admin = await getCurrentUser();
  if (!admin) redirect("/login");
  if (admin.role !== "ADMIN") redirect(`/panel/${admin.role.toLowerCase()}`);
  const [cases, supports, activeCount] = await Promise.all([
    db.patientCase.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { createdAt: "asc" }, include: { child: { include: { guardians: { where: { isPrimary: true }, include: { guardian: { include: { user: true } } } } } } } }),
    db.user.findMany({ where: { role: "SUPPORT", status: "ACTIVE", supportProfile: { isNot: null } }, orderBy: { firstName: "asc" }, include: { supportProfile: true } }),
    db.patientCase.count({ where: { status: "ACTIVE" } }),
  ]);
  const supportOptions = supports.map((support) => ({ id: support.id, name: `${support.firstName} ${support.lastName}`, employeeCode: support.supportProfile!.employeeCode }));
  return <main className="admin-page"><aside className="admin-rail"><span className="admin-wordmark">PDgrowth</span><nav><a className="active" href="#review">بررسی پرونده‌ها <b>{cases.length}</b></a><a href="#active">پرونده‌های فعال <b>{activeCount}</b></a><a href="#users">کاربران</a></nav><div className="admin-profile"><span>{admin.firstName.slice(0, 1)}</span><div><strong>{admin.firstName} {admin.lastName}</strong><small>مدیر سامانه</small></div></div></aside><section className="admin-content" id="review"><header className="admin-heading"><div><span>صف بررسی</span><h1>پرونده‌های جدید</h1><p>اطلاعات را بررسی کنید و مسئول پیگیری را مشخص کنید.</p></div><strong>{cases.length} پرونده منتظر تصمیم</strong></header><div className="review-list">{cases.length ? cases.map((patientCase) => { const guardian = patientCase.child.guardians[0]?.guardian.user; return <CaseReviewCard key={patientCase.id} caseId={patientCase.id} caseNumber={patientCase.caseNumber} childName={`${patientCase.child.firstName} ${patientCase.child.lastName}`} childNationalIdLast4={patientCase.child.nationalIdLast4} guardianName={guardian ? `${guardian.firstName} ${guardian.lastName}` : "—"} guardianPhone={guardian?.phone ?? "—"} doctorName={patientCase.referringDoctorName ?? "—"} doctorMedicalCode={patientCase.referringDoctorMedicalCode} createdAt={faDate(patientCase.createdAt)} supports={supportOptions} /> }) : <div className="review-empty"><strong>پرونده‌ای در انتظار بررسی نیست</strong><p>پرونده‌های جدید پس از تکمیل ثبت‌نام والد در این بخش نمایش داده می‌شوند.</p></div>}</div></section></main>;
}
