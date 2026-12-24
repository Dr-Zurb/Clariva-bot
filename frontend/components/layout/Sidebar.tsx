"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  LayoutDashboard,
  ListChecks,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import type { LucideProps } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { DashboardCounts } from "@/hooks/useDashboardCounts";
import { loadSocialBoard, warmSocial } from "@/components/dashboard/social/social-board-cache";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<LucideProps>;
  exact?: boolean;
  /** When set, renders a numeric badge using this key from DashboardCounts. */
  badgeKey?: keyof DashboardCounts;
}

/** Setup — pinned above the main ops nav (verify lives inside Getting started). */
const setupNavItems: NavItem[] = [
  {
    href: "/dashboard/getting-started",
    label: "Getting started",
    icon: ListChecks,
  },
];

const mainNavItems: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard, exact: true },
  {
    href: "/dashboard/opd-today",
    label: "OPD",
    icon: Users,
    badgeKey: "opdLive",
  },
  { href: "/dashboard/patients-v2", label: "Patients", icon: User },
  {
    href: "/dashboard/insights",
    label: "Insights",
    icon: BarChart3,
  },
  {
    href: "/dashboard/alerts",
    label: "Alerts",
    icon: Bell,
    badgeKey: "dashboardEventsUnread",
  },
  { href: "/dashboard/social", label: "Social", icon: Sparkles },
];

interface SidebarProps {
  isMobileOpen?: boolean;
  onClose?: () => void;
  /** Live badge counts from useDashboardCounts. Hidden when null or 0. */
  counts?: DashboardCounts | null;
  /** Desktop collapse-to-icons state. Ignored on mobile. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  /** Hide after setup complete + verified (GS-D5). */
  hideGettingStarted?: boolean;
  /** Warms the Social board on hover so the first open is already in memory. */
  token?: string;
  /** The plan has no Social. It stays in the menu, with a lock and no dot. */
  socialLocked?: boolean;
}

/**
 * Dashboard sidebar — flat nav, lucide icons.
 *
 * Getting started sits at the top (verify is step 1 inside it), separated from
 * the main ops nav. Settings + Integrations live in the profile dropdown (DL-7).
 *
 * Desktop expanded: collapse control floats top-right (clears nav labels).
 * Desktop collapsed: expand control is the first nav row — same py-2 / h-4 icon
 * rhythm as real links (no tiny orphan chip + dead space).
 * Mobile: full-width drawer; no collapse toggle.
 */
export function Sidebar({
  isMobileOpen = false,
  onClose,
  counts,
  collapsed = false,
  onToggleCollapse,
  hideGettingStarted = false,
  token = "",
  socialLocked = false,
}: SidebarProps) {
  const pathname = usePathname();
  const [socialUnread, setSocialUnread] = useState(false);

  useEffect(() => {
    if (!token || socialLocked) return;
    let gone = false;
    const look = () => {
      void loadSocialBoard(token, { fresh: true })
        .then((cards) => {
          if (gone) return;
          setSocialUnread(cards.some((card) => (card.unread ?? 0) > 0));
        })
        .catch(() => undefined);
    };
    look();
    window.addEventListener("focus", look);
    return () => {
      gone = true;
      window.removeEventListener("focus", look);
    };
  }, [token, socialLocked]);

  const visibleSetupItems = setupNavItems.filter((item) => {
    if (item.href === "/dashboard/getting-started" && hideGettingStarted) {
      return false;
    }
    return true;
  });

  const navLinkChrome = cn(
    "relative flex items-center rounded-md py-2 text-sm transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  );

  function renderNavItem({
    href,
    label,
    icon: Icon,
    exact,
    badgeKey,
  }: NavItem) {
    const basePath = href.split("#")[0];
    const isActive = exact
      ? pathname === href || pathname === basePath
      : pathname.startsWith(basePath);

    const count = badgeKey != null && counts != null ? counts[badgeKey] : 0;
    const locked = href === "/dashboard/social" && socialLocked;
    const socialDot = href === "/dashboard/social" && socialUnread && !locked;

    const prefetchSocial = () => {
      if (href === "/dashboard/social" && token && !locked) warmSocial(token);
    };

    const linkEl = (
      <Link
        href={href}
        onClick={onClose}
        onPointerEnter={prefetchSocial}
        onPointerDown={prefetchSocial}
        onFocus={prefetchSocial}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          navLinkChrome,
          collapsed ? "justify-center px-2" : "px-3",
          isActive
            ? "bg-primary/10 text-primary font-medium"
            : locked
              ? "text-muted-foreground hover:bg-muted/50"
              : "text-foreground hover:bg-muted/50"
        )}
      >
        <span className={cn("relative shrink-0", !collapsed && "mr-2")}>
          <Icon className="h-4 w-4" strokeWidth={2} />
          {collapsed && (count > 0 || socialDot) && (
            <span
              data-social-unread={socialDot ? "" : undefined}
              className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary"
            />
          )}
        </span>

        {!collapsed && label}

        {!collapsed && count > 0 && (
          <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-medium leading-none text-primary-foreground">
            {count > 99 ? "99+" : count}
          </span>
        )}
        {!collapsed && socialDot && (
          <span
            data-social-unread=""
            aria-hidden
            className="ml-auto h-2 w-2 rounded-full bg-primary"
          />
        )}
        {locked && (
          <>
            <span className="sr-only">, locked</span>
            {!collapsed && <Lock className="ml-auto h-3.5 w-3.5" aria-hidden />}
          </>
        )}
      </Link>
    );

    if (collapsed) {
      const tooltipLabel =
        count > 0
          ? `${label} (${count > 99 ? "99+" : count})`
          : locked
            ? `${label}, locked`
            : label;
      return (
        <Tooltip key={href}>
          <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
          <TooltipContent side="right">{tooltipLabel}</TooltipContent>
        </Tooltip>
      );
    }

    return <span key={href}>{linkEl}</span>;
  }

  return (
    <TooltipProvider delayDuration={300}>
      <>
        {isMobileOpen && (
          <button
            type="button"
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            aria-label="Close menu"
          />
        )}
        <aside
          className={cn(
            "relative z-50 flex h-full shrink-0 flex-col border-r border-border bg-background",
            "md:relative md:flex-shrink-0 md:transition-[width] md:duration-200 md:ease-in-out",
            collapsed ? "md:w-14" : "md:w-56",
            "fixed inset-y-0 left-0 w-56 transition-transform duration-200 ease-in-out md:translate-x-0",
            isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          )}
        >
          {/* Expanded desktop only — float collapse top-right */}
          {!collapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Collapse sidebar"
                  className={cn(
                    "absolute top-2 right-2 z-10 hidden items-center justify-center rounded-md p-2 text-muted-foreground transition-colors md:flex",
                    "hover:bg-muted/50 hover:text-foreground",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  )}
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={2} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Collapse sidebar</TooltipContent>
            </Tooltip>
          )}

          <nav
            className={cn(
              "flex flex-1 flex-col gap-0.5 p-3",
              collapsed ? "pt-3 md:pt-3" : "pt-3 md:pt-10"
            )}
            aria-label="Main navigation"
          >
            {/* Collapsed desktop — expand sits in the nav stack like a sibling icon row */}
            {collapsed && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    aria-label="Expand sidebar"
                    className={cn(
                      navLinkChrome,
                      "hidden w-full justify-center px-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground md:flex"
                    )}
                  >
                    <PanelLeftOpen className="h-4 w-4 shrink-0" strokeWidth={2} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Expand sidebar</TooltipContent>
              </Tooltip>
            )}

            {visibleSetupItems.map(renderNavItem)}

            {visibleSetupItems.length > 0 ? (
              <div
                role="separator"
                aria-hidden
                className="mx-1 my-2 border-t border-border"
              />
            ) : null}

            {mainNavItems.map(renderNavItem)}
          </nav>
        </aside>
      </>
    </TooltipProvider>
  );
}
