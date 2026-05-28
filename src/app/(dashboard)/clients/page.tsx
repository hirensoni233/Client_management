import { createClient } from "@/lib/supabase/server";
import { ClientList } from "@/components/clients/client-list";

export default async function ClientsPage() {
  const supabase = await createClient();

  const [{ data: clients }, { data: staff }] = await Promise.all([
    supabase
      .from("clients")
      .select("id,name,pan,mobile,email,assigned_staff_id,active,created_at,updated_at,deleted_at,category,dob,address")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("users")
      .select("id,auth_user_id,name,email,role,active,created_at")
      .eq("active", true)
      .order("name", { ascending: true }),
  ]);

  return <ClientList initialClients={clients ?? []} staff={staff ?? []} />;
}
