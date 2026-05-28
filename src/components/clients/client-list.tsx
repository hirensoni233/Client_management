"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import type { Client, UserProfile } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/shared/toast-provider";

export function ClientList({
  initialClients,
  staff,
}: {
  initialClients: Client[];
  staff: UserProfile[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [clients, setClients] = useState(initialClients);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    pan: "",
    mobile: "",
    email: "",
    category: "Individual",
    assigned_staff_id: "",
  });

  const filtered = useMemo(() => {
    return clients.filter((client) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q || client.name.toLowerCase().includes(q) || client.pan.toLowerCase().includes(q);
      const matchesStatus = status === "all" || (status === "active" ? client.active : !client.active);
      const matchesStaff =
        staffFilter === "all" || String(client.assigned_staff_id ?? "") === String(staffFilter);
      return matchesSearch && matchesStatus && matchesStaff;
    });
  }, [clients, search, status, staffFilter]);

  async function addClient() {
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        pan: form.pan.toUpperCase(),
        mobile: form.mobile.trim() ? form.mobile.trim() : null,
        email: form.email.trim() ? form.email.trim() : null,
        assigned_staff_id: form.assigned_staff_id ? Number(form.assigned_staff_id) : null,
        active: true,
      }),
    });

    if (!res.ok) {
      const body = await res.json();
      notify(body.error ?? "Failed to add client", "error");
      return;
    }

    const body = await res.json();
    setClients((prev) => [body.client, ...prev]);
    setOpen(false);
    setForm({ name: "", pan: "", mobile: "", email: "", category: "Individual", assigned_staff_id: "" });
    notify("Client created");
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          <p className="text-sm text-muted">Manage profile, vault and ITR documents.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus size={16} className="mr-2" />
          Add New Client
        </Button>
      </div>

      <div className="surface flex flex-wrap gap-3 rounded-xl border border-default p-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or PAN"
            className="pl-9"
          />
        </div>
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
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="surface rounded-xl border border-default">
        <DataTable
          headers={["Client Name", "PAN", "Mobile", "Email", "Assigned Staff", "Status"]}
        >
          {filtered.map((client) => (
            <DataRow
              key={client.id}
              role="button"
              tabIndex={0}
              className="cursor-pointer hover:bg-[var(--surface-2)]"
              onClick={() => router.push(`/clients/${client.id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(`/clients/${client.id}`);
                }
              }}
            >
              <DataCell>{client.name}</DataCell>
              <DataCell>{client.pan}</DataCell>
              <DataCell>{client.mobile ?? "-"}</DataCell>
              <DataCell>{client.email ?? "-"}</DataCell>
              <DataCell>{staff.find((s) => s.id === client.assigned_staff_id)?.name ?? "Unassigned"}</DataCell>
              <DataCell>
                <Badge className={client.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-800"}>
                  {client.active ? "Active" : "Inactive"}
                </Badge>
              </DataCell>
            </DataRow>
          ))}
        </DataTable>
      </div>

      <Modal open={open} title="Add New Client" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <Input placeholder="Full Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          <Input placeholder="PAN" value={form.pan} onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))} />
          <Input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))} />
          <Input placeholder="Email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
          <select
            className="h-10 w-full rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
          >
            <option value="Individual">Individual</option>
            <option value="Firm">Firm</option>
            <option value="Company">Company</option>
          </select>
          <select
            className="h-10 w-full rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={form.assigned_staff_id}
            onChange={(e) => setForm((p) => ({ ...p, assigned_staff_id: e.target.value }))}
          >
            <option value="">Unassigned</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addClient}>Save Client</Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
