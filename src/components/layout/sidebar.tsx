"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Users, BriefcaseBusiness, Shield, ScrollText, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/types/database";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/work-management", label: "Work Management", icon: BriefcaseBusiness },
  { href: "/payment", label: "Payment", icon: Wallet },
];

const ADMIN_ITEMS = [
  { href: "/admin", label: "Admin Panel", icon: Shield },
  { href: "/audit-log", label: "Audit Log", icon: ScrollText },
];

export function Sidebar({
  role,
  collapsed = false,
  onNavigate,
  className,
}: {
  role: AppRole;
  collapsed?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  const items = role === "admin" ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS;
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "surface h-screen border-r border-default p-3 transition-all duration-200",
        collapsed ? "w-20" : "w-64",
        className,
      )}
    >
      <div className={cn("mb-4 px-2 text-xs font-semibold uppercase tracking-wider text-muted", collapsed && "text-center")}>
        {collapsed ? "CA" : "CA Operations"}
      </div>
      <nav className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center rounded-lg px-3 py-2 text-sm font-medium transition",
                collapsed ? "justify-center" : "gap-2",
                active
                  ? "bg-[var(--primary)] text-[var(--primary-contrast)]"
                  : "hover:bg-[var(--surface-2)]",
              )}
            >
              <Icon size={16} />
              {!collapsed ? <span>{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
