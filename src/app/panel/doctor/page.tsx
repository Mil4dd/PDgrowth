import { redirect } from "next/navigation";
import { DoctorPanelClient } from "@/components/doctor/doctor-panel-client";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function DoctorPanelPage() {
  const doctor = await getCurrentUser();
  if (!doctor) redirect("/login");
  if (doctor.role !== "DOCTOR") redirect(`/panel/${doctor.role.toLowerCase()}`);
  if (doctor.status !== "ACTIVE") redirect("/login");

  // Access rule: only cases with an ACTIVE CaseDoctor link to this doctor.
  // Internal support notes are never selected, so they cannot leak into this page.
  const assignments = await db.caseDoctor.findMany({
    where: { doctorId: doctor.id, status: "ACTIVE", patientCase: { status: { notIn: ["PENDING_REVIEW", "ARCHIVED"] } } },
    orderBy: { assignedAt: "desc" },
    select: {
      patientCase: {
        select: {
          id: true, caseNumber: true, status: true, startedAt: true,
          child: { select: { firstName: true, lastName: true, birthDate: true, gender: true, guardians: { where: { isPrimary: true }, select: { relationship: true, guardian: { select: { user: { select: { firstName: true, lastName: true } } } } } } } },
          supporters: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, select: { isPrimary: true, support: { select: { firstName: true, lastName: true } } } },
          activities: {
            where: { OR: [{ publicSummary: { not: null } }, { referToDoctor: true }] },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, outcome: true, status: true, publicSummary: true, referToDoctor: true, createdAt: true, author: { select: { firstName: true, lastName: true } } },
          },
        },
      },
    },
  });

  const cases = assignments.map(({ patientCase: item }) => {
    const guardian = item.child.guardians[0];
    const needsAttention = item.status === "WAITING_FOR_DOCTOR" || Boolean(item.activities[0]?.referToDoctor);
    return { ...item, guardian, needsAttention };
  }).sort((a, b) => Number(b.needsAttention) - Number(a.needsAttention));
  const attentionCount = cases.filter((item) => item.needsAttention).length;

  const profile = await db.doctorProfile.findUnique({
    where: { userId: doctor.id },
    select: { medicalCode: true, specialty: true, clinicAddress: true, isVerified: true },
  });
  return <DoctorPanelClient firstName={doctor.firstName} lastName={doctor.lastName} phone={doctor.phone}
    profile={profile} cases={cases} attentionCount={attentionCount} />;
}
