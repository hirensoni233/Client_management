import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Tabs } from "@/components/ui/tabs";
import { ClientOverviewTab } from "@/components/clients/client-overview-tab";
import { VaultTab } from "@/components/clients/vault-tab";
import { ItrFilesTab } from "@/components/clients/itr-files-tab";
import { requireAuth } from "@/lib/auth";

const TAB_VALUES = new Set(["overview", "vault", "itr"]);

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const rawTab = (await searchParams).tab ?? "vault";
  const defaultTab = TAB_VALUES.has(rawTab) ? rawTab : "overview";
  const clientId = Number(id);

  if (!Number.isInteger(clientId) || clientId <= 0) {
    notFound();
  }
  const user = await requireAuth();
  const supabase = await createClient();

  const [{ data: client }, { data: staff }, { data: vault }, { data: itrFiles }, { data: workStatus }] =
    await Promise.all([
      supabase
        .from("clients")
        .select("id,name,pan,dob,mobile,email,address,category,assigned_staff_id,active,created_at,updated_at,deleted_at")
        .eq("id", clientId)
        .single(),
      supabase.from("users").select("id,auth_user_id,name,email,role,active,created_at").eq("active", true),
      supabase
        .from("vault_credentials")
        .select("id,client_id,type,label,username_encrypted,password_encrypted,iv,auth_tag,created_by,updated_at")
        .eq("client_id", clientId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("itr_files")
        .select("id,client_id,ay,file_name,file_type,size_bytes,storage_path,uploaded_by,created_at")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false }),
      supabase
        .from("work_status")
        .select("id,client_id,ay,status,remarks,updated_by,updated_at")
        .eq("client_id", clientId)
        .order("updated_at", { ascending: false }),
    ]);

  if (!client) {
    notFound();
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{client.name}</h1>
        <p className="text-sm text-muted">PAN: {client.pan}</p>
      </div>

      <Tabs
        defaultValue={defaultTab}
        queryKey="tab"
        items={[
          {
            value: "overview",
            label: "Overview",
            content: <ClientOverviewTab client={client} staff={staff ?? []} currentUserRole={user.role} />,
          },
          {
            value: "vault",
            label: "Vault",
            content: <VaultTab client={client} credentials={vault ?? []} />,
          },
          {
            value: "itr",
            label: "ITR Files",
            content: (
              <ItrFilesTab
                clientId={client.id}
                files={itrFiles ?? []}
                userRole={user.role}
                workStatuses={workStatus ?? []}
              />
            ),
          },
        ]}
      />
    </section>
  );
}
