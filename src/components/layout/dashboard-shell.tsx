"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { SessionTimeout } from "@/components/shared/session-timeout";
import type { NotificationItem, UserProfile } from "@/types/database";

export function DashboardShell({
  user,
  notifications,
  children,
}: {
  user: UserProfile;
  notifications: NotificationItem[];
  children: React.ReactNode;
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <Sidebar role={user.role} collapsed={sidebarCollapsed} className="max-md:hidden" />

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 md:hidden" onClick={() => setMobileOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <Sidebar role={user.role} collapsed={false} className="h-full w-72" onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-1 flex-col">
        <Topbar
          user={user}
          notifications={notifications}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 px-3 py-4 md:px-5">{children}</main>
      </div>

      <SessionTimeout />
    </div>
  );
}
