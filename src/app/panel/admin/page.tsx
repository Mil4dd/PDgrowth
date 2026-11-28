import { redirect } from "next/navigation";
import { AdminPanelClient } from "@/components/admin/admin-panel-client";
import { getCurrentUser } from "@/lib/auth";
import { toLatinDigits } from "@/lib/case-doctor";
import { db } from "@/lib/db";

const childSummary = {
  firstName: true, lastName: true, nationalIdLast4: true,
  guardians: {
    where: { isPrimary: true },
    select: { guardian: { select: { user: { select: { firstName: true, lastName: true, phone: true } } } } },
  },
} as const;

export default async function AdminPanelPage() {
  const admin = await getCurrentUser();
  if (!admin) redirect("/login");
  if (admin.role !== "ADMIN") redirect(`/panel/${admin.role.toLowerCase()}`);
  const [cases, supportUsers, supportUsersWithCases, activeCases, allCases, doctors] = await Promise.all([
    db.patientCase.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { createdAt: "asc" }, include: { child: { select: childSummary } } }),
    db.user.findMany({ where: { role: "SUPPORT", status: "ACTIVE", supportProfile: { isNot: null } }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, lastName: true, supportProfile: { select: { employeeCode: true } } } }),
    db.user.findMany({
      where: { role: "SUPPORT", supportProfile: { isNot: null } },
      orderBy: { firstName: "asc" },
      select: {
        id: true, firstName: true, lastName: true, phone: true, status: true,
        supportProfile: { select: { employeeCode: true } },
        supportCases: {
          where: { status: "ACTIVE" },
          select: {
            caseId: true,
            patientCase: {
              select: {
                id: true,
                caseNumber: true,
                status: true,
                child: { select: { firstName: true, lastName: true } },
              },
            },
          },
        },
        _count: { select: { supportCases: { where: { status: "ACTIVE" } } } },
      },
    }),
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
    db.patientCase.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        child: { select: childSummary },
        doctors: { where: { status: "ACTIVE" }, select: { doctor: { select: { id: true, firstName: true, lastName: true } } } },
        supporters: { where: { status: "ACTIVE" }, select: { support: { select: { id: true, firstName: true, lastName: true } } } },
        activities: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, createdAt: true, author: { select: { firstName: true, lastName: true } }, outcome: true, publicSummary: true } },
      },
    }),
    db.user.findMany({
      where: { role: "DOCTOR", status: "ACTIVE", deletedAt: null, doctorProfile: { is: { isVerified: true } } },
      orderBy: { lastName: "asc" },
      select: { id: true, firstName: true, lastName: true, phoneVerifiedAt: true, doctorProfile: { select: { medicalCode: true, specialty: true } }, _count: { select: { doctorCases: { where: { status: "ACTIVE" } } } } },
    }),
  ]);
  const supportOptions = supportUsers.map((support) => ({ id: support.id, name: `${support.firstName} ${support.lastName}`, employeeCode: support.supportProfile!.employeeCode }));

  // Transform supportUsersWithCases for the UI
  const supportUIData = supportUsersWithCases.map((support) => ({
    id: support.id,
    firstName: support.firstName,
    lastName: support.lastName,
    phone: support.phone,
    status: support.status,
    supportProfile: support.supportProfile,
    _count: support._count,
    cases: support.supportCases.map((sc) => ({
      id: sc.patientCase.id,
      caseNumber: sc.patientCase.caseNumber,
      status: sc.patientCase.status,
      child: sc.patientCase.child,
    })),
  }));
  const doctorOptions = doctors.map((doctor) => ({ id: doctor.id, name: `${doctor.firstName} ${doctor.lastName}`, medicalCode: doctor.doctorProfile!.medicalCode, specialty: doctor.doctorProfile!.specialty }));
  const doctorsByMedicalCode = Object.fromEntries(doctorOptions.map((d) => [toLatinDigits(d.medicalCode).trim(), d.id]));

  return <AdminPanelClient
    adminName={`${admin.firstName} ${admin.lastName}`}
    pendingCases={cases}
    activeCases={activeCases}
    allCases={allCases}
    doctors={doctors}
    supports={supportUIData}
    supportOptions={supportOptions}
    doctorOptions={doctorOptions}
    doctorsByMedicalCode={doctorsByMedicalCode}
  />;
}
