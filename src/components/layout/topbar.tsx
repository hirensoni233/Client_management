"use client";

import { ArrowLeft, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import type { NotificationItem, UserProfile } from "@/types/database";
import { GlobalSearch } from "@/components/shared/global-search";
import { NotificationsBell } from "@/components/shared/notifications-bell";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { LogoutButton } from "@/components/layout/logout-button";

export function Topbar({
  user,
  notifications,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
}: {
  user: UserProfile;
  notifications: NotificationItem[];
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const canGoBack = pathname !== "/";

  return (
    <header className="surface sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-default px-4 py-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-default md:hidden"
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden h-10 w-10 items-center justify-center rounded-lg border border-default md:inline-flex"
          aria-label="Toggle sidebar"
        >
          {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          disabled={!canGoBack}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-default px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-2">
        <NotificationsBell initial={notifications} />
        <ThemeToggle />
        <div className="rounded-lg border border-default px-3 py-2 text-sm">
          <p className="font-semibold leading-none">{user.name}</p>
          <p className="mt-1 text-xs text-muted">{user.role}</p>
        </div>
        <LogoutButton />
      </div>
    </header>
  );
}
