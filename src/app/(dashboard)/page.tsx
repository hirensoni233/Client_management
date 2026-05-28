import { createClient } from "@/lib/supabase/server";
import { getCurrentAy } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";

export default async function DashboardPage() {
  const supabase = await createClient();
  const ay = getCurrentAy();

  const [{ count: totalClients }, { data: pendingWork }, { data: staffWorkload }] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase
      .from("work_status")
      .select("id,status")
      .eq("ay", ay)
      .not("status", "eq", "Filed"),
    supabase
      .from("clients")
      .select("assigned_staff_id, users!clients_assigned_staff_id_fkey(name)")
      .is("deleted_at", null),
  ]);

  const workloadMap = new Map<string, number>();
  (staffWorkload ?? []).forEach((row: any) => {
    const name = row.users?.name ?? "Unassigned";
    workloadMap.set(name, (workloadMap.get(name) ?? 0) + 1);
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <CardBody>
            <p className="text-sm text-muted">Total Clients</p>
            <p className="mt-1 text-3xl font-bold">{totalClients ?? 0}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-sm text-muted">Pending ITR ({ay})</p>
            <p className="mt-1 text-3xl font-bold">{pendingWork?.length ?? 0}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-sm text-muted">Active AY</p>
            <p className="mt-1 text-3xl font-bold">{ay}</p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Staff Workload Summary" description="Client assignment count by staff member" />
        <CardBody>
          <DataTable headers={["Staff", "Assigned Clients"]}>
            {[...workloadMap.entries()].map(([name, count]) => (
              <DataRow key={name}>
                <DataCell>{name}</DataCell>
                <DataCell>{count}</DataCell>
              </DataRow>
            ))}
          </DataTable>
        </CardBody>
      </Card>
    </div>
  );
}
