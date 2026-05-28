import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/database";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("id,user_id,title,description,read,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(12);

  return <DashboardShell user={user} notifications={(notifications ?? []) as NotificationItem[]}>{children}</DashboardShell>;
}
