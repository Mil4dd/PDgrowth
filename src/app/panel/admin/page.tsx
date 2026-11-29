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

const openCaseStatuses = new Set(["ACTIVE", "WAITING_FOR_GUARDIAN", "WAITING_FOR_DOCTOR", "FOLLOW_UP"]);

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
            patientCase: {
              select: {
                id: true, childId: true,
                caseNumber: true,
                status: true,
                child: { select: { firstName: true, lastName: true } },
                doctors: {
                  where: { status: "ACTIVE", doctor: { role: "DOCTOR", status: "ACTIVE", deletedAt: null } },
                  select: { doctor: { select: { id: true, firstName: true, lastName: true } } },
                },
              },
            },
          },
        },
        _count: { select: {
          messages: { where: { visibility: "CASE_MEMBERS", voidedAt: null } },
          caseActivities: true,
        } },
      },
    }),
    db.patientCase.findMany({
      where: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } },
      orderBy: { startedAt: "desc" },
      select: {
        id: true, caseNumber: true, status: true, referringDoctorName: true, referringDoctorMedicalCode: true,
        child: { select: { firstName: true, lastName: true } },
        doctors: { where: { status: "ACTIVE", isPrimary: true }, select: { canViewPreviousVisits: true, doctor: { select: { id: true, firstName: true, lastName: true } } } },
        supporters: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, select: { support: { select: { firstName: true, lastName: true } } } },
      },
    }),
    db.patientCase.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true, caseNumber: true, status: true, createdAt: true, startedAt: true, closedAt: true,
        referringDoctorName: true, referringDoctorMedicalCode: true,
        child: { select: childSummary },
        doctors: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, select: { canViewPreviousVisits: true, doctor: { select: { id: true, firstName: true, lastName: true } } } },
        supporters: { where: { status: "ACTIVE" }, select: { support: { select: { id: true, firstName: true, lastName: true } } } },
        activities: { orderBy: { createdAt: "desc" }, take: 5, select: { id: true, createdAt: true, author: { select: { firstName: true, lastName: true } }, outcome: true, publicSummary: true } },
      },
    }),
    db.user.findMany({
      where: { role: "DOCTOR", deletedAt: null, doctorProfile: { isNot: null } },
      orderBy: { lastName: "asc" },
      select: { id: true, firstName: true, lastName: true, phone: true, status: true, phoneVerifiedAt: true, doctorProfile: { select: { medicalCode: true, specialty: true, clinicAddress: true, isVerified: true } }, _count: { select: { doctorCases: { where: { status: "ACTIVE" } } } } },
    }),
  ]);
  const supportOptions = supportUsers.map((support) => ({ id: support.id, name: `${support.firstName} ${support.lastName}`, employeeCode: support.supportProfile!.employeeCode }));

  const supportUIData = supportUsersWithCases.map(({ supportCases, _count, ...support }) => {
    const openCases = supportCases.filter(({ patientCase }) => openCaseStatuses.has(patientCase.status));
    const doctors = new Map<string, { id: string; name: string; caseCount: number }>();
    for (const { patientCase } of openCases) {
      for (const { doctor } of patientCase.doctors) {
        const collaborator = doctors.get(doctor.id);
        if (collaborator) collaborator.caseCount++;
        else doctors.set(doctor.id, { id: doctor.id, name: `${doctor.firstName} ${doctor.lastName}`, caseCount: 1 });
      }
    }
    return {
      ...support,
      doctors: [...doctors.values()].sort((a, b) => b.caseCount - a.caseCount || a.name.localeCompare(b.name, "fa")),
      patientCount: new Set(openCases.map(({ patientCase }) => patientCase.childId)).size,
      openCaseCount: openCases.length,
      replyCount: _count.messages,
      followUpCount: _count.caseActivities,
      cases: supportCases.map(({ patientCase: { id, caseNumber, status, child } }) => ({ id, caseNumber, status, child })),
    };
  });
  const doctorOptions = doctors.flatMap(({ id, firstName, lastName, status, doctorProfile }) =>
    status === "ACTIVE" && doctorProfile?.isVerified
      ? [{ id, name: `${firstName} ${lastName}`, medicalCode: doctorProfile.medicalCode, specialty: doctorProfile.specialty }]
      : []);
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
