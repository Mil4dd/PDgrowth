"use client";

import { useState } from "react";
import { PortalHero, PortalShell } from "@/components/portal/portal-shell";
import { CaseInbox } from "@/components/portal/case-inbox";
import { SupportWorkspace, type QueueRow, type RecentActivity, type Section, type TodayAction } from "@/components/support/support-workspace";

type Counts = { new: number; retry: number; waiting: number; urgent: number; done: number };

export function SupportPanelClient({ firstName, user, navCounts, rows, today, recent, counts }: {
  firstName: string;
  user: { name: string; roleLabel: string };
  navCounts: { new: string; followups: string };
  rows: QueueRow[]; today: TodayAction[]; recent: RecentActivity[]; counts: Counts;
}) {
  const [section, setSection] = useState<Section>("queue");

  return <PortalShell
    brandSubtitle="مرکز پشتیبانی بیمار" navLabel="میز کار تیم پشتیبانی" crumb="Patient Support / میز کار شرکت"
    user={user}
    nav={[
      { label: "نمای کلی صف", icon: "⌂", active: section === "queue", onClick: () => setSection("queue") },
      { label: "ارجاع‌های جدید", icon: "♧", badge: navCounts.new, active: section === "queue", onClick: () => setSection("queue") },
      { label: "پیام‌های بیماران", icon: "؟", onClick: () => setSection("questions"), active: section === "questions" },
      { label: "پیگیری تماس‌ها", icon: "◷", badge: navCounts.followups, active: section === "followups", onClick: () => setSection("followups") },
      { label: "گزارش فعالیت", icon: "▤", active: section === "activity", onClick: () => setSection("activity") },
    ]}
    sidecard={{ title: "همراهی انسانی، پیگیری منظم", text: "هر پرونده یک خانواده است که منتظر شنیده‌شدن است.", note: "راهنمای تماس و ثبت اقدام" }}
  >
    {section === "queue" ? <PortalHero sharedBanner eyebrow="میز کار تیم پشتیبانی" title={<>سلام {firstName}، همراهی امروز از اینجا شروع می‌شود</>} text="ارجاع‌های تازه، تماس‌های در انتظار و پیگیری‌ها را اولویت‌بندی کنید؛ هر پیگیری به خانواده کمک می‌کند مسیر را با اطمینان بیشتری ادامه دهد.">
      <div className="pt-call-line"><span className="pt-live" /> وضعیت صف به‌روز است <span>·</span><span>یک روز کاری منظم و همراهانه</span></div>
    </PortalHero> : null}
    {section === "questions" ? <CaseInbox /> : <SupportWorkspace rows={rows} today={today} recent={recent} counts={counts} currentSection={section} />}
  </PortalShell>;
}
