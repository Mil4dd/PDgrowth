import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CaseMessages } from "@/components/portal/case-messages";
import { getCurrentUser, rolePath } from "@/lib/auth";
import { conversationCase } from "@/lib/case-conversation";
import { db } from "@/lib/db";

export default async function ConversationPage({ params }: { params: Promise<{ caseId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { caseId } = await params;
  const patientCase = await db.patientCase.findFirst({
    where: conversationCase(caseId, user),
    select: { caseNumber: true, status: true },
  });
  if (!patientCase) notFound();
  return <main className="guardian-dashboard">
    <header><Link className="text-link" href={rolePath(user.role)}>بازگشت به پنل</Link></header>
    <section className="case-conversation">
      <h1>گفتگوی پرونده {patientCase.caseNumber}</h1>
      <CaseMessages caseId={caseId} readOnly={patientCase.status === "CLOSED" || patientCase.status === "ARCHIVED"} />
    </section>
  </main>;
}
