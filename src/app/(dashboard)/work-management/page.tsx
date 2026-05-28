import { createClient } from "@/lib/supabase/server";
import { getCurrentAy } from "@/lib/utils";
import { WorkManagementView } from "@/components/work/work-management-view";
import { requireAuth } from "@/lib/auth";

export default async function WorkManagementPage() {
  await requireAuth();
  const supabase = await createClient();
  const ay = getCurrentAy();

  const [{ data: clients }, { data: statuses }, { data: deadlines }, { data: staff }] = await Promise.all([
    supabase
      .from("clients")
      .select("id,name,pan,assigned_staff_id,active,deleted_at")
      .is("deleted_at", null),
    supabase
      .from("work_status")
      .select("id,client_id,ay,status,remarks,updated_by,updated_at")
      .eq("ay", ay),
    supabase.from("ay_deadlines").select("id,ay,due_date").eq("ay", ay).maybeSingle(),
    supabase.from("users").select("id,auth_user_id,name,email,role,active,created_at").eq("active", true),
  ]);

  return (
    <WorkManagementView
      initialClients={clients ?? []}
      initialStatuses={statuses ?? []}
      defaultAy={ay}
      deadline={deadlines?.due_date ?? null}
      staff={staff ?? []}
    />
  );
}
