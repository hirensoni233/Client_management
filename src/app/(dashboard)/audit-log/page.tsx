import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";

export default async function AuditLogPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("id,user_id,action,client_id,metadata,ip,created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Audit Log</h1>
      <Card>
        <CardHeader title="Recent Activity" description="Append-only security and operations trail" />
        <CardBody>
          {(logs ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-default p-4 text-sm text-muted">
              No audit entries yet. Actions like login, vault reveal/copy, file upload/download, and status updates
              will appear here.
            </p>
          ) : null}
          <DataTable headers={["When", "User", "Action", "Client", "IP", "Metadata"]}>
            {(logs ?? []).map((log) => (
              <DataRow key={log.id}>
                <DataCell>{new Date(log.created_at).toLocaleString()}</DataCell>
                <DataCell>{log.user_id ?? "-"}</DataCell>
                <DataCell>{log.action}</DataCell>
                <DataCell>{log.client_id ?? "-"}</DataCell>
                <DataCell>{log.ip ?? "-"}</DataCell>
                <DataCell>
                  <pre className="max-w-xs overflow-auto text-xs">{JSON.stringify(log.metadata)}</pre>
                </DataCell>
              </DataRow>
            ))}
          </DataTable>
        </CardBody>
      </Card>
    </section>
  );
}
