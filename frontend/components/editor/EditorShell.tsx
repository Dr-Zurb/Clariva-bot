"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLogout } from "@/hooks/useLogout";
import { cn } from "@/lib/utils";

const SIDEBAR_COLLAPSED_KEY = "clariva.editor.sidebar.collapsed";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "ED";
}

const navLinkChrome = cn(
  "relative flex items-center rounded-md py-2 text-sm transition-colors",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
);

/**
 * Editor shell — same header and rail as Staff, with one item.
 * No clinic routes, search, or Start consult.
 */
export function EditorShell({
  children,
  profileName,
  profileEmail,
}: {
  children: React.ReactNode;
  profileName: string;
  profileEmail?: string | null;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const handleLogout = useLogout();
  const onCard = pathname.startsWith("/editor/");
  const listActive = pathname === "/editor";

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (stored !== null) setCollapsed(stored === "true");
    } catch {
      // localStorage unavailable
    }
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const listLink = (
    <Link
      href="/editor"
      aria-current={listActive ? "page" : undefined}
      className={cn(
        navLinkChrome,
        collapsed ? "justify-center px-2" : "px-3",
        listActive
          ? "bg-primary/10 font-medium text-primary"
          : "text-foreground hover:bg-muted/50"
      )}
    >
      <Clapperboard className={cn("h-4 w-4 shrink-0", !collapsed && "mr-2")} strokeWidth={2} />
      {!collapsed && "Content"}
    </Link>
  );

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
        <header
          className={cn(
            "sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-border px-4",
            "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60"
          )}
        >
          <div className="flex items-center gap-2">
            <Link
              href="/editor"
              className="flex select-none items-center"
              aria-label="Axolem editor home"
            >
              <img
                src="/brand/axolem/logo-light-navbar.svg"
                alt=""
                width={249}
                height={68}
                className="h-10 w-auto dark:hidden"
              />
              <img
                src="/brand/axolem/logo-dark-navbar.svg"
                alt=""
                width={249}
                height={68}
                className="hidden h-10 w-auto dark:block"
              />
            </Link>
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
              Editor
            </span>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open profile menu">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                  {initials(profileName)}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <p className="truncate text-sm font-medium text-foreground">{profileName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {profileEmail?.trim() || "Editor"}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void handleLogout()}
                className="flex cursor-pointer items-center gap-2 text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside
            className={cn(
              "relative z-50 hidden flex-col border-r border-border bg-background lg:flex",
              "flex-shrink-0 transition-[width] duration-200 ease-in-out",
              collapsed ? "w-14" : "w-56"
            )}
          >
            {!collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapse}
                    aria-label="Collapse sidebar"
                    className={cn(
                      "absolute right-2 top-2 z-10 flex items-center justify-center rounded-md p-2 text-muted-foreground transition-colors",
                      "hover:bg-muted/50 hover:text-foreground",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    )}
                  >
                    <PanelLeftClose className="h-4 w-4" strokeWidth={2} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar</TooltipContent>
              </Tooltip>
            ) : null}

            <nav
              className={cn(
                "flex flex-1 flex-col gap-0.5 p-3",
                collapsed ? "pt-3" : "pt-10"
              )}
              aria-label="Editor navigation"
            >
              {collapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={toggleCollapse}
                      aria-label="Expand sidebar"
                      className={cn(
                        navLinkChrome,
                        "w-full justify-center px-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      <PanelLeftOpen className="h-4 w-4 shrink-0" strokeWidth={2} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Expand sidebar</TooltipContent>
                </Tooltip>
              ) : null}
              {collapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>{listLink}</TooltipTrigger>
                  <TooltipContent side="right">Content</TooltipContent>
                </Tooltip>
              ) : (
                listLink
              )}
            </nav>
          </aside>

          <main
            id="editor-main"
            tabIndex={-1}
            className={cn(
              "flex min-h-0 flex-1 flex-col",
              onCard ? "overflow-hidden" : "overflow-auto p-4 lg:p-6"
            )}
          >
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
