"use client";

/**
 * Sidebar Navigation
 *
 * User name on top, then the icon + text nav with active state.
 */

import { useI18n } from "@/lib/i18n/provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChartColumn,
  Inbox,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

const navItems: ReadonlyArray<{
  label: "Dashboard" | "Overview" | "Inbox" | "Campaigns" | "DM Logs" | "Members" | "Settings" | "Diagnostics";
  href: string;
  icon: LucideIcon;
}> = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Overview", href: "/overview", icon: ChartColumn },
  { label: "Inbox", href: "/inbox", icon: Inbox },
  { label: "Campaigns", href: "/campaigns", icon: Megaphone },
  { label: "DM Logs", href: "/logs", icon: ScrollText },
  { label: "Members", href: "/members", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Diagnostics", href: "/diagnostics", icon: Activity },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string | null;
}

export default function Sidebar({ isOpen, onClose, userName }: SidebarProps) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-dvh w-64 max-w-[85vw] shrink-0 bg-surface border-r border-border flex flex-col
          transition-transform duration-200 ease-out
          lg:h-full lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Same reason as the top bar: the drawer is full height, so the
            name would otherwise land under the status bar. */}
        <div
          className="px-4 py-4 border-b border-border"
          style={{ paddingTop: "calc(1rem + env(safe-area-inset-top))" }}
        >
          <Link
            href="/settings"
            onClick={onClose}
            className="flex min-w-0 items-center gap-3 rounded px-2 py-1.5 hover:bg-surface-hover"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
              {userName ? (
                userName.charAt(0).toUpperCase()
              ) : (
                <UserRound className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span
              className={`truncate text-base font-semibold ${
                userName ? "text-foreground" : "text-muted"
              }`}
            >
              {userName ?? t("Add your name")}
            </span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded text-sm
                  ${
                    isActive
                      ? "bg-surface-hover text-foreground font-medium"
                      : "text-muted hover:text-foreground hover:bg-surface-hover"
                  }
                `}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
