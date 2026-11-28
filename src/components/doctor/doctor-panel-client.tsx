"use client";

import { useState } from "react";
import { PortalHero, PortalShell } from "@/components/portal/portal-shell";
import { DoctorWorkspace, type Section, type CaseItem } from "@/components/doctor/doctor-workspace";

const faNumber = new Intl.NumberFormat("fa-IR");

export function DoctorPanelClient({ firstName, lastName, cases, attentionCount }: { firstName: string; lastName: string; cases: CaseItem[]; attentionCount: number }) {
  const [section, setSection] = useState<Section>("patients");

  return <PortalShell
    brandSubtitle="پنل پزشک" navLabel="میز کار پزشک" crumb="Doctor / میز کار پزشک"
    user={{ name: `${firstName} ${lastName}`, roleLabel: "پزشک معالج" }}
    nav={[
      { label: "بیماران من", icon: "⌂", active: section === "patients", onClick: () => setSection("patients"), badge: faNumber.format(cases.length) },
      { label: "درباره‌ی من", icon: "ℹ", active: section === "about", onClick: () => setSection("about") },
    ]}
    sidecard={{ title: "توجه متمرکز، کیفیت نتیجه", text: "هر نظر پزشک بخشی از مسیر درمان کودک است.", note: "در تیم پشتیبانی اعتماد دارید" }}
  >
    {section === "patients" ? <PortalHero eyebrow="پنل پزشک" title={<>سلام دکتر {lastName}، بیماران شما منتظر نظر شما هستند</>} text="وضعیت بیماران و گزارش‌های تیم پشتیبانی در این صفحه است. نظرات و توصیه‌های شما برای مسیر درمان هر کودک بسیار مهم است.">
      <div className="pt-call-line"><span className="pt-live" /> {attentionCount} پرونده نیازمند نظر شما <span>·</span><span>{cases.length} کل پرونده</span></div>
    </PortalHero> : null}
    <DoctorWorkspace cases={cases} attentionCount={attentionCount} currentSection={section} />
  </PortalShell>;
}
