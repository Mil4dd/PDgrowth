"use client";

import { useState } from "react";
import { PortalHero, PortalShell } from "@/components/portal/portal-shell";
import { AdminWorkspace, type Section } from "@/components/admin/admin-workspace";
import type { DoctorOption } from "@/components/admin/case-review-card";

const faNumber = new Intl.NumberFormat("fa-IR");

export function AdminPanelClient({
  adminName, pendingCases, activeCases, allCases, doctors, supports, supportOptions, doctorOptions, doctorsByMedicalCode
}: {
  adminName: string;
  pendingCases: Parameters<typeof AdminWorkspace>[0]["pendingCases"];
  activeCases: Parameters<typeof AdminWorkspace>[0]["activeCases"];
  allCases?: Parameters<typeof AdminWorkspace>[0]["allCases"];
  doctors: Parameters<typeof AdminWorkspace>[0]["doctors"];
  supports?: Parameters<typeof AdminWorkspace>[0]["supports"];
  supportOptions: { id: string; name: string; employeeCode: string }[];
  doctorOptions: DoctorOption[];
  doctorsByMedicalCode: Record<string, string>;
}) {
  const [section, setSection] = useState<Section>("review");
  const withoutDoctor = activeCases.filter((item) => !item.doctors.length).length;

  return <PortalShell
    brandSubtitle="پنل مدیر" navLabel="صفحه مدیریت" crumb="Admin / صفحه مدیریت"
    user={{ name: adminName, roleLabel: "مدیر سامانه" }}
    nav={[
      { label: "صف بررسی", icon: "✓", active: section === "review", onClick: () => setSection("review"), badge: faNumber.format(pendingCases.length) },
      { label: "پرونده‌های فعال", icon: "●", active: section === "active", onClick: () => setSection("active"), badge: faNumber.format(activeCases.length) },
      { label: "مدیریت پرونده‌ها", icon: "⚙", active: section === "cases", onClick: () => setSection("cases"), badge: allCases ? faNumber.format(allCases.length) : "—" },
      { label: "پزشکان", icon: "👨‍⚕️", active: section === "doctors", onClick: () => setSection("doctors"), badge: faNumber.format(doctors.length) },
      { label: "تیم پشتیبانی", icon: "👥", active: section === "support", onClick: () => setSection("support"), badge: supports ? faNumber.format(supports.length) : "—" },
      { label: "گزارش فعالیت", icon: "📋", active: section === "audit", onClick: () => setSection("audit") },
    ]}
    sidecard={{ title: "توازن، سرعت، کیفیت", text: "هر پرونده منتظر نظارتی دقیق و اختصاص هوشمندانه است.", note: "بازنگری روزانه صفحه سلامت نظام" }}
  >
    {section === "review" ? <PortalHero eyebrow="صف بررسی" title={<>سلام {adminName.split(" ")[0]}، {pendingCases.length} پرونده منتظر شماست</>} text="هر پرونده جدید را بررسی کنید، مسئول پیگیری و پزشک معالج را مشخص کنید تا مسیر درمان شروع شود.">
      <div className="pt-call-line"><span className="pt-live" /> سامانه فعال است <span>·</span><span>{withoutDoctor} پرونده بدون پزشک</span></div>
    </PortalHero> : null}
    <AdminWorkspace
      pendingCases={pendingCases}
      activeCases={activeCases}
      allCases={allCases}
      doctors={doctors}
      supports={supports}
      supportOptions={supportOptions}
      doctorOptions={doctorOptions}
      doctorsByMedicalCode={doctorsByMedicalCode}
      currentSection={section}
    />
  </PortalShell>;
}
