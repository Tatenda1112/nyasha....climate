"use client";
import Link from "next/link";
import { useUser } from "@/hooks/useUser";

const NAV = [
  {
    section: "OVERVIEW",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: GridIcon },
      { label: "Zone Analysis", href: "/zones", icon: GlobeIcon },
    ],
  },
  {
    section: "MODELLING",
    items: [
      { label: "Yield Modelling", href: "/yield-modelling", icon: ActivityIcon },
      { label: "Insurance Performance", href: "/insurance-performance", icon: BarIcon },
      { label: "ARIMAX Forecasts", href: "/arimax", icon: TrendIcon },
    ],
  },
  {
    section: "DATA",
    items: [
      { label: "Farmer Survey", href: "/farmer-survey", icon: UsersIcon },
      { label: "Policy Simulator", href: "/simulator", icon: SettingsIcon },
      { label: "Reports", href: "/reports", icon: FileIcon },
    ],
  },
];

export function Sidebar({ activePage }: { activePage: string }) {
  const { user, logout } = useUser();

  return (
    <aside className="w-[212px] min-h-screen bg-[#0f0f0f] flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-white/[.06]">
        <p className="text-white text-[12px] font-semibold leading-tight">
          Climate Risk &amp; Insurance
        </p>
        <p className="text-[#555] text-[10px] mt-0.5">Research Platform • HIT</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        {NAV.map(({ section, items }) => (
          <div key={section} className="mb-4">
            <p className="text-[#333] text-[9px] uppercase tracking-[.1em] font-semibold px-2 mb-1">
              {section}
            </p>
            {items.map(({ label, href, icon: Icon }) => {
              const active = activePage === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2.5 px-2 py-1.5 rounded-[6px] text-[12px] mb-0.5 transition-colors ${
                    active
                      ? "bg-white/[.08] text-white font-medium"
                      : "text-[#666] hover:text-[#aaa]"
                  }`}
                >
                  <Icon />
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User */}
      <div className="px-5 py-3 border-t border-white/[.06]">
        <p className="text-white text-[11px] font-medium truncate">
          {user?.full_name || user?.email || "Researcher"}
        </p>
        <p className="text-[#555] text-[10px] capitalize">{user?.role || "researcher"}</p>
        <button
          onClick={logout}
          className="mt-2 text-[10px] text-[#444] hover:text-[#888] transition-colors"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────
function GridIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="5" height="5" rx="1" />
      <rect x="8" y="1" width="5" height="5" rx="1" />
      <rect x="1" y="8" width="5" height="5" rx="1" />
      <rect x="8" y="8" width="5" height="5" rx="1" />
    </svg>
  );
}
function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="7" cy="7" r="6" />
      <ellipse cx="7" cy="7" rx="2.5" ry="6" />
      <line x1="1" y1="7" x2="13" y2="7" />
    </svg>
  );
}
function ActivityIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="1,7 4,3 7,9 10,5 13,7" />
    </svg>
  );
}
function BarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="8" width="3" height="5" />
      <rect x="5.5" y="5" width="3" height="8" />
      <rect x="10" y="2" width="3" height="11" />
    </svg>
  );
}
function TrendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="1,10 5,6 8,8 13,3" />
      <polyline points="9,3 13,3 13,7" />
    </svg>
  );
}
function UsersIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="5" cy="4" r="2.5" />
      <path d="M1 12c0-2.2 1.8-4 4-4s4 1.8 4 4" />
      <circle cx="11" cy="4" r="2" />
      <path d="M13 12c0-1.7-1-3-2.5-3.5" />
    </svg>
  );
}
function SettingsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="7" cy="7" r="2" />
      <path d="M7 1v2M7 11v2M1 7h2M11 7h2M2.9 2.9l1.4 1.4M9.7 9.7l1.4 1.4M2.9 11.1l1.4-1.4M9.7 4.3l1.4-1.4" />
    </svg>
  );
}
function FileIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M8 1H3a1 1 0 00-1 1v10a1 1 0 001 1h8a1 1 0 001-1V6L8 1z" />
      <polyline points="8,1 8,6 13,6" />
      <line x1="4" y1="9" x2="10" y2="9" />
      <line x1="4" y1="11" x2="8" y2="11" />
    </svg>
  );
}
