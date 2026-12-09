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

export function Nav({ items = NAV_ITEMS }: { items?: NavItem[] }) {
  return (
    <nav className="tw-nav" aria-label="Main">
      <span className="tw-nav__brand">TechWish Sourcing</span>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.to === "/"} className="tw-nav__link">
          {item.label}
          {item.tag && <span className="tw-nav__tag">{item.tag}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
