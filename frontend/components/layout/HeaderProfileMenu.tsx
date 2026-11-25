"use client";

import { useEffect, useState } from "react";
import { User, Settings, Sun, Moon, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useLogout } from "@/hooks/useLogout";
import { applyTheme, readTheme, type AppTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface HeaderProfileMenuProps {
  userEmail?: string | null;
  /** admin-console-v2 · acon2-01: show Admin console (admins only). */
  isAdmin?: boolean;
}

/**
 * Profile dropdown in the header right zone.
 *
 * Items:
 *   1. Doctor email (muted label)
 *   2. Settings → /dashboard/settings
 *   3. Theme — light, or dim (the `.dark` palette)
 *   4. Admin console → /admin/verifications (admins only)
 *   5. ── separator ──
 *   6. Log out (calls supabase.auth.signOut)
 *
 * The standalone <LogoutButton> is intentionally NOT rendered in the header
 * anymore — its action is inlined here. LogoutButton.tsx remains exported
 * for other consumers.
 *
 * @see task-ui-B1-header-redesign.md § Profile dropdown
 */
export function HeaderProfileMenu({
  userEmail,
  isAdmin = false,
}: HeaderProfileMenuProps) {
  const handleLogout = useLogout();
  const [theme, setTheme] = useState<AppTheme>("light");

  useEffect(() => {
    setTheme(readTheme());
  }, []);

  function handleThemeToggle() {
    const next: AppTheme = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open profile menu">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-muted">
            <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        {userEmail && (
          <>
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuItem asChild>
          <Link
            href="/dashboard/settings"
            className="flex cursor-pointer items-center gap-2"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={handleThemeToggle}
          className="flex cursor-pointer items-center gap-2"
        >
          {theme === "dark" ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
          {theme === "dark" ? "Theme: dim" : "Theme: light"}
        </DropdownMenuItem>

        {isAdmin ? (
          <DropdownMenuItem asChild>
            <Link
              href="/admin/verifications"
              className="flex cursor-pointer items-center gap-2"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin console
            </Link>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => void handleLogout()}
          className="flex cursor-pointer items-center gap-2 text-destructive focus:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
