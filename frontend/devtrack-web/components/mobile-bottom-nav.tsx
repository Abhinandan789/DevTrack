"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  BookmarkIcon,
  BriefcaseIcon,
  CalendarIcon,
  HomeIcon,
  LayersIcon,
} from "@/components/ui/icons";

const tabs = [
  { href: "/dashboard", label: "Home", icon: HomeIcon },
  { href: "/jobs", label: "Jobs", icon: BriefcaseIcon },
  { href: "/saved", label: "Saved", icon: BookmarkIcon },
  { href: "/applications", label: "Apps", icon: LayersIcon },
  { href: "/calendar", label: "Cal", icon: CalendarIcon },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = pathname === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                isActive
                  ? "bg-[var(--cta-bg)] text-[var(--cta-fg)] shadow-sm"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
