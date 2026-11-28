import { redirect } from "next/navigation";
import { AdminPanelClient } from "@/components/admin/admin-panel-client";
import { getCurrentUser } from "@/lib/auth";
import { toLatinDigits } from "@/lib/case-doctor";
import { db } from "@/lib/db";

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
  const doctorOptions = doctors.map((doctor) => ({ id: doctor.id, name: `${doctor.firstName} ${doctor.lastName}`, medicalCode: doctor.doctorProfile!.medicalCode, specialty: doctor.doctorProfile!.specialty }));
  const suggestDoctor = (code: string | null) => code ? doctorOptions.find((doctor) => doctor.medicalCode === toLatinDigits(code).trim())?.id ?? null : null;

  return <AdminPanelClient
    adminName={`${admin.firstName} ${admin.lastName}`}
    pendingCases={cases}
    activeCases={activeCases}
    doctors={doctors}
    supportOptions={supportOptions}
    doctorOptions={doctorOptions}
    suggestDoctor={suggestDoctor}
  />;
}
