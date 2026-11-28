import type { ReactNode } from "react";
import { LogoutButton } from "@/components/portal/logout-button";
import "./portal.css";

export type PortalNavItem = { href?: string; label: string; icon: string; badge?: string | number; soon?: boolean; active?: boolean; onClick?: () => void };
type PortalShellProps = {
  brandSubtitle: string;
  navLabel: string;
  nav: PortalNavItem[];
  crumb: string;
  user: { name: string; roleLabel: string };
  sidecard: { title: string; text: string; note?: string };
  children: ReactNode;
};

function NavLink({ item, children, className }: { item: PortalNavItem; children: ReactNode; className?: string }) {
  if (item.onClick) return <button type="button" className={`pt-navbtn${className ? ` ${className}` : ""}`} onClick={item.onClick} aria-current={item.active ? "page" : undefined}>{children}</button>;
  return <a href={item.href} className={className} aria-current={item.active ? "page" : undefined}>{children}</a>;
}

export function PortalShell({ brandSubtitle, navLabel, nav, crumb, user, sidecard, children }: PortalShellProps) {
  return <div className="pt-shell">
    <aside className="pt-sidebar">
      <div className="pt-brand"><div className="pt-logo">PD</div><div><b>PD Growth</b><small>{brandSubtitle}</small></div></div>
      <div>
        <div className="pt-navlabel">{navLabel}</div>
        <nav className="pt-nav" aria-label={navLabel}>
          {nav.map((item) => <NavLink key={item.href || item.label} item={item} className={item.active ? "active" : undefined}><span className="pt-ico" aria-hidden="true">{item.icon}</span>{item.label}{item.soon ? <em className="soon">به‌زودی</em> : item.badge !== undefined && item.badge !== 0 && item.badge !== "۰" ? <em>{item.badge}</em> : null}</NavLink>)}
        </nav>
      </div>
      <div className="pt-sidecard"><b>{sidecard.title}</b><p>{sidecard.text}</p>{sidecard.note ? <span>{sidecard.note}</span> : null}</div>
    </aside>
    <main className="pt-main" id="top">
      <header className="pt-top">
        <span className="pt-crumb">{crumb}</span>
        <div className="pt-profile"><div className="pt-avatar" aria-hidden="true">{user.name.slice(0, 1)}</div><div><b>{user.name}</b><small>{user.roleLabel}</small></div><LogoutButton /></div>
      </header>
      <nav className="pt-mobile-nav" aria-label={navLabel}>{nav.map((item) => <NavLink key={item.href || item.label} item={item} className={item.active ? "active" : undefined}>{item.label}</NavLink>)}</nav>
      <div className="pt-wrap">{children}</div>
    </main>
  </div>;
}

export function PortalHero({ eyebrow, title, text, children }: { eyebrow: string; title: ReactNode; text: ReactNode; children?: ReactNode }) {
  return <section className="pt-welcome"><div className="pt-welcome-copy"><span className="pt-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p>{children}</div></section>;
}

export function PrivacyNote({ title, children }: { title: string; children: ReactNode }) {
  return <section className="pt-privacy"><b>🔒 {title}</b><br />{children}</section>;
}
