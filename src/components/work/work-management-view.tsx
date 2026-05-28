"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Download } from "lucide-react";
import type { WorkStatus, UserProfile } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/toast-provider";

type WorkClient = {
  id: number;
  name: string;
  pan: string;
  assigned_staff_id: number | null;
  active: boolean;
};

export function WorkManagementView({
  initialClients,
  initialStatuses,
  defaultAy,
  deadline,
  staff,
}: {
  initialClients: WorkClient[];
  initialStatuses: WorkStatus[];
  defaultAy: string;
  deadline: string | null;
  staff: UserProfile[];
}) {
  const [ay, setAy] = useState(defaultAy);
  const [statusFilter, setStatusFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [statuses] = useState(initialStatuses);
  const { notify } = useToast();

  const statusMap = useMemo(() => {
    const map = new Map<number, WorkStatus>();
    statuses.filter((item) => item.ay === ay).forEach((item) => map.set(item.client_id, item));
    return map;
  }, [statuses, ay]);

  const rows = useMemo(() => {
    return initialClients.filter((client) => {
      const status = statusMap.get(client.id)?.status === "Filed" ? "Filed" : "Pending";
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      const matchesStaff =
        staffFilter === "all" || String(client.assigned_staff_id ?? "") === String(staffFilter);
      return matchesStatus && matchesStaff;
    });
  }, [initialClients, statusMap, statusFilter, staffFilter]);

  const summary = useMemo(() => {
    const total = initialClients.length;
    const filed = initialClients.filter((c) => (statusMap.get(c.id)?.status ?? "") === "Filed").length;
    const pending = initialClients.length - filed;

    return { total, filed, pending, progress: total ? Math.round((filed / total) * 100) : 0 };
  }, [initialClients, statusMap]);

  const dueWarning = useMemo(() => {
    if (!deadline) return false;
    const due = new Date(deadline).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
    return diffDays <= 7 && summary.pending > 0;
  }, [deadline, summary.pending]);

  async function exportExcel() {
    const res = await fetch(`/api/work/export?ay=${encodeURIComponent(ay)}`);
    if (!res.ok) {
      notify("Export failed", "error");
      return;
    }

    const blob = await res.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `work-status-${ay}.xlsx`;
    link.click();
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Work Management</h1>
          <p className="text-sm text-muted">Track AY completion by client and staff</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={ay}
            onChange={(e) => setAy(e.target.value)}
          >
            <option value={defaultAy}>{defaultAy}</option>
          </select>
          <Button variant="outline" onClick={exportExcel}>
            <Download size={16} className="mr-2" />
            Export Excel
          </Button>
        </div>
      </div>

      {dueWarning ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-100 px-3 py-2 text-amber-900">
          <AlertTriangle size={16} />
          <p className="text-sm">Deadline {deadline} is within 7 days and pending filings remain.</p>
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-4">
        <SummaryCard title="Total Clients" value={summary.total} />
        <SummaryCard title="ITR Filed" value={summary.filed} />
        <SummaryCard title="ITR Pending" value={summary.pending} />
        <SummaryCard title="Completion %" value={summary.progress} />
      </div>

      <Card>
        <CardHeader title="Progress" description={`${summary.progress}% complete for AY ${ay}`} />
        <CardBody>
          <div className="mb-4 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div className="h-full bg-[var(--primary)]" style={{ width: `${summary.progress}%` }} />
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            <select
              className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
            >
              <option value="all">All Staff</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Filed">Filed</option>
            </select>
          </div>

          <DataTable
            headers={[
              "Client Name",
              "PAN",
              "Assigned Staff",
              "ITR Status",
              "Last Updated",
              "Source",
            ]}
          >
            {rows.map((client) => {
              const item = statusMap.get(client.id);
              const status = item?.status === "Filed" ? "Filed" : "Pending";
              const statusClass =
                status === "Filed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800";

              return (
                <DataRow key={client.id}>
                  <DataCell>
                    <Link href={`/clients/${client.id}?tab=itr`} className="font-semibold text-[var(--primary)] hover:underline">
                      {client.name}
                    </Link>
                  </DataCell>
                  <DataCell>{client.pan}</DataCell>
                  <DataCell>{staff.find((s) => s.id === client.assigned_staff_id)?.name ?? "Unassigned"}</DataCell>
                  <DataCell>
                    <Badge className={statusClass}>{status}</Badge>
                  </DataCell>
                  <DataCell>{item?.updated_at ? new Date(item.updated_at).toLocaleString() : "-"}</DataCell>
                  <DataCell>
                    Update from Client ITR Files
                  </DataCell>
                </DataRow>
              );
            })}
          </DataTable>
        </CardBody>
      </Card>
    </section>
  );
}

function SummaryCard({ title, value }: { title: string; value: number }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted">{title}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
      </CardBody>
    </Card>
  );
}
