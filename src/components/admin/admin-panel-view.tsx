"use client";

import { useMemo, useState } from "react";
import type { SystemSettings, UserProfile } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/shared/toast-provider";

export function AdminPanelView({
  staff,
  clients,
  settings,
  pendingItrCount,
}: {
  staff: UserProfile[];
  clients: {
    id: number;
    name: string;
    pan: string;
    assigned_staff_id: number | null;
    active: boolean;
    deleted_at: string | null;
  }[];
  settings: SystemSettings;
  pendingItrCount: number;
}) {
  const { notify } = useToast();
  const [staffList, setStaffList] = useState(staff);
  const [clientList, setClientList] = useState(clients);
  const [open, setOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<UserProfile | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [staffForm, setStaffForm] = useState({ name: "", email: "", role: "staff", active: true });
  const [firmForm, setFirmForm] = useState(settings);
  const [deadlineAy, setDeadlineAy] = useState("2025-26");
  const [deadlineDate, setDeadlineDate] = useState("");

  const staffWorkload = useMemo(() => {
    const map = new Map<number | "unassigned", number>();
    clientList.forEach((client) => {
      const key = client.assigned_staff_id ?? "unassigned";
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return map;
  }, [clientList]);

  async function saveStaff() {
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(staffForm),
    });

    if (!res.ok) {
      notify("Unable to create staff", "error");
      return;
    }

    const body = await res.json();
    setStaffList((prev) => [body.user, ...prev]);
    setOpen(false);
    setStaffForm({ name: "", email: "", role: "staff", active: true });
    notify("Staff account created");
  }

  async function toggleStaff(user: UserProfile) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, active: !user.active }),
    });

    if (!res.ok) {
      notify("Failed to update staff", "error");
      return;
    }

    setStaffList((prev) => prev.map((item) => (item.id === user.id ? { ...item, active: !item.active } : item)));
    notify("Staff updated");
  }

  async function assignClient(clientId: number, staffId: string) {
    const res = await fetch("/api/admin/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, staffId: staffId ? Number(staffId) : null }),
    });

    if (!res.ok) {
      notify("Assignment update failed", "error");
      return;
    }

    const nextStaffId = staffId ? Number(staffId) : null;
    setClientList((prev) =>
      prev.map((item) => (item.id === clientId ? { ...item, assigned_staff_id: nextStaffId } : item)),
    );
    notify("Client assignment updated");
  }

  async function saveSettings() {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(firmForm),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Failed to save settings", "error");
      return;
    }

    notify("Settings saved");
  }

  async function saveDeadline() {
    const res = await fetch("/api/admin/deadline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ay: deadlineAy, dueDate: deadlineDate }),
    });

    if (!res.ok) {
      notify("Unable to set deadline", "error");
      return;
    }

    notify("AY deadline saved");
  }

  async function setUserPassword() {
    if (!passwordUser) return;
    if (newPassword.trim().length < 8) {
      notify("Password must be at least 8 characters", "error");
      return;
    }

    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: passwordUser.id, password: newPassword.trim() }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Unable to set password", "error");
      return;
    }

    setPasswordOpen(false);
    setPasswordUser(null);
    setNewPassword("");
    notify("Password updated");
  }

  async function importClients(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/clients/import", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const body = await res.json();
      notify(body.error ?? "Import failed", "error");
      return;
    }

    notify("Clients imported");
    window.location.reload();
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Admin Panel</h1>

      <div className="grid gap-3 md:grid-cols-4">
        <Metric title="Total Clients" value={clientList.length} />
        <Metric title="Pending ITR" value={pendingItrCount} />
        <Metric title="Staff Count" value={staffList.length} />
        <Metric title="Active Staff" value={staffList.filter((item) => item.active).length} />
      </div>

      <Card>
        <CardHeader
          title="Staff Users"
          description="Create, edit, and deactivate staff accounts"
          action={<Button onClick={() => setOpen(true)}>Add Staff</Button>}
        />
        <CardBody>
          <DataTable headers={["Name", "Email", "Role", "Active", "Clients", "Actions"]}>
            {staffList.map((user) => (
              <DataRow key={user.id}>
                <DataCell>{user.name}</DataCell>
                <DataCell>{user.email}</DataCell>
                <DataCell>{user.role}</DataCell>
                <DataCell>{String(user.active)}</DataCell>
                <DataCell>{staffWorkload.get(user.id) ?? 0}</DataCell>
                <DataCell>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => toggleStaff(user)}>
                      {user.active ? "Deactivate" : "Activate"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPasswordUser(user);
                        setPasswordOpen(true);
                      }}
                    >
                      Set Password
                    </Button>
                  </div>
                </DataCell>
              </DataRow>
            ))}
          </DataTable>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Client Assignment" description="Assign clients to staff members" />
        <CardBody>
          <DataTable headers={["Client", "PAN", "Assigned Staff"]}>
            {clientList.map((client) => (
              <DataRow key={client.id}>
                <DataCell>{client.name}</DataCell>
                <DataCell>{client.pan}</DataCell>
                <DataCell>
                  <select
                    className="h-9 rounded-lg border border-default bg-[var(--surface)] px-2 text-sm"
                    value={String(client.assigned_staff_id ?? "")}
                    onChange={(e) => assignClient(client.id, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {staffList
                      .filter((person) => person.active)
                      .map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                  </select>
                </DataCell>
              </DataRow>
            ))}
          </DataTable>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="System Settings" description="Firm profile, permissions and FY settings" />
        <CardBody>
          <div className="grid gap-3 md:grid-cols-2">
            <Input
              placeholder="Firm Name"
              value={firmForm.firm_name}
              onChange={(e) => setFirmForm((p) => ({ ...p, firm_name: e.target.value }))}
            />
            <Input
              placeholder="Logo URL"
              value={firmForm.logo_url ?? ""}
              onChange={(e) => setFirmForm((p) => ({ ...p, logo_url: e.target.value || null }))}
            />
            <Input
              type="number"
              min={1}
              max={12}
              placeholder="Financial year start month"
              value={firmForm.financial_year_start_month}
              onChange={(e) =>
                setFirmForm((p) => ({
                  ...p,
                  financial_year_start_month: Number(e.target.value),
                }))
              }
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={firmForm.allow_staff_all_clients}
                onChange={(e) =>
                  setFirmForm((p) => ({
                    ...p,
                    allow_staff_all_clients: e.target.checked,
                  }))
                }
              />
              Allow staff to view all clients
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={firmForm.enforce_mfa}
                onChange={(e) =>
                  setFirmForm((p) => ({
                    ...p,
                    enforce_mfa: e.target.checked,
                  }))
                }
              />
              Enforce MFA (TOTP)
            </label>
          </div>
          <Button className="mt-3" onClick={saveSettings}>
            Save Settings
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="AY Deadline" description="Set due date for reminders and warnings" />
        <CardBody>
          <div className="flex flex-wrap gap-2">
            <Input
              value={deadlineAy}
              onChange={(e) => setDeadlineAy(e.target.value)}
              placeholder="AY (e.g. 2025-26)"
              className="max-w-40"
            />
            <Input
              type="date"
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="max-w-48"
            />
            <Button onClick={saveDeadline}>Save Deadline</Button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Client Import (CSV)" description="Bulk import with PAN validation" />
        <CardBody>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/templates/client-import-template.csv"
              download
              className="text-sm font-semibold text-[var(--primary)] underline"
            >
              Download CSV Template
            </a>
            <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-default px-3 text-sm">
              Choose CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void importClients(file);
                  }
                }}
              />
            </label>
          </div>
        </CardBody>
      </Card>

      <Modal open={open} title="Create Staff User" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <Input
            placeholder="Full Name"
            value={staffForm.name}
            autoComplete="off"
            onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            placeholder="Email"
            type="email"
            autoComplete="off"
            value={staffForm.email}
            onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
          />
          <select
            className="h-10 w-full rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={staffForm.role}
            onChange={(e) => setStaffForm((p) => ({ ...p, role: e.target.value }))}
          >
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveStaff}>Create</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={passwordOpen}
        title={`Set Password${passwordUser ? `: ${passwordUser.name}` : ""}`}
        onClose={() => setPasswordOpen(false)}
      >
        <div className="space-y-3">
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="New password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPasswordOpen(false)}>
              Cancel
            </Button>
            <Button onClick={setUserPassword}>Update Password</Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function Metric({ title, value }: { title: string; value: number }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted">{title}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
      </CardBody>
    </Card>
  );
}
