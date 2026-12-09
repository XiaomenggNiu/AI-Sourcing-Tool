import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

export interface NavItem {
  to: string;
  label: string;
  tag?: string;
}

/** Screens in nav order (§7). */
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Today" },
  { to: "/search-strategy", label: "Search strategy" },
  { to: "/messages", label: "Messages" },
  { to: "/outreach", label: "Outreach" },
  { to: "/content", label: "Content", tag: "P1" },
  { to: "/apply-preview", label: "Apply page preview" },
];

export function Nav({ items = NAV_ITEMS, account }: { items?: NavItem[]; account?: ReactNode }) {
  return (
    <nav className="antra-nav" aria-label="Main">
      <span className="antra-nav__brand">Antra Sourcing</span>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.to === "/"} className="antra-nav__link">
          {item.label}
          {item.tag && <span className="antra-nav__tag">{item.tag}</span>}
        </NavLink>
      ))}
      {account && <div className="antra-nav__account">{account}</div>}
    </nav>
  );
}
