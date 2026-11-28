import { redirect } from "next/navigation";
import { GuardianOnboardingForm } from "@/components/onboarding/guardian-onboarding-form";
import { SetPasswordForm } from "@/components/auth/set-password-form";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function GuardianPanelPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "GUARDIAN") redirect(`/panel/${user.role.toLowerCase()}`);
  const guardian = await db.guardianProfile.findUnique({ where: { userId: user.id }, include: { children: { include: { child: { include: { cases: { orderBy: { createdAt: "desc" } } } } } } } });
  if (!guardian?.children.length) return <main className="guardian-page"><GuardianOnboardingForm /></main>;
  const relation = guardian.children[0];
  const patientCase = relation.child.cases[0];
  return <main className="guardian-dashboard"><header><span className="panel-logo">PDgrowth</span><div><small>پرونده {patientCase?.caseNumber}</small><h1>سلام {user.firstName}</h1></div></header><section className="case-overview"><div><span>کودک</span><strong>{relation.child.firstName} {relation.child.lastName}</strong></div><div><span>پزشک معرفی‌شده</span><strong>{patientCase?.referringDoctorName}</strong></div><div><span>وضعیت پرونده</span><strong className="pending-status">در انتظار بررسی</strong></div></section>{!user.passwordHash ? <SetPasswordForm /> : null}</main>;
}
