"use client";

import { cn } from "cn";
import {
  CalendarDaysIcon,
  ChartNoAxesColumnIcon,
  ClipboardListIcon,
  KeyRoundIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const icons = {
  events: CalendarDaysIcon,
  dashboard: ChartNoAxesColumnIcon,
  defaultForm: ClipboardListIcon,
  users: UsersIcon,
  password: KeyRoundIcon,
};

export type NavLink = {
  href: string;
  label: string;
  icon: keyof typeof icons;
};

/** The admin sections as iOS-style tabs: the open one is a lit pill. */
export function NavLinks({
  links,
  pathname,
}: {
  links: NavLink[];
  /** "" when not known yet: no tab is lit. */
  pathname: string;
}) {
  return (
    <nav
      aria-label="Sections"
      className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]"
    >
      {links.map(({ href, label, icon }) => {
        const Icon = icons[icon];
        const open = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={open ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground/60 transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              open &&
                "bg-(--glass-bg-strong) text-foreground shadow-[inset_0_1px_0_var(--glass-edge),0_1px_3px_rgb(1_40_70/0.14)]",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {/* On a phone only the open tab shows its name, as in iOS. */}
            <span className={open ? undefined : "max-sm:sr-only"}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Reads the address, so it must sit inside a Suspense boundary. */
export function NavBar({ links }: { links: NavLink[] }) {
  return <NavLinks links={links} pathname={usePathname()} />;
}
