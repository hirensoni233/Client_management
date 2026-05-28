import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPanelView } from "@/components/admin/admin-panel-view";

export default async function AdminPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const [{ data: staff }, { data: clients }, { data: settings }, { count: pendingItr }] = await Promise.all([
    supabase
      .from("users")
      .select("id,auth_user_id,email,name,role,active,created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("clients")
      .select("id,name,pan,assigned_staff_id,active,deleted_at")
      .is("deleted_at", null),
    supabase.from("system_settings").select("*").limit(1).maybeSingle(),
    supabase
      .from("work_status")
      .select("id", { count: "exact", head: true })
      .not("status", "eq", "Filed"),
  ]);

  let safeSettings = settings;
  if (!safeSettings) {
    const { data: inserted } = await supabase
      .from("system_settings")
      .insert({ firm_name: "CA Firm Dashboard", financial_year_start_month: 4 })
      .select("*")
      .single();
    safeSettings = inserted;
  }

  return (
    <AdminPanelView
      staff={staff ?? []}
      clients={clients ?? []}
      settings={safeSettings as any}
      pendingItrCount={pendingItr ?? 0}
    />
  );
}
