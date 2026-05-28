"use client";

import { useState } from "react";
import type { Client, UserProfile, AppRole } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/toast-provider";
import { Modal } from "@/components/ui/modal";

export function ClientOverviewTab({
  client,
  staff,
  currentUserRole,
}: {
  client: Client;
  staff: UserProfile[];
  currentUserRole: AppRole;
}) {
  const [form, setForm] = useState(client);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteInput, setDeleteInput] = useState("");
  const { notify } = useToast();

  async function save() {
    const res = await fetch(`/api/clients/${client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (!res.ok) {
      notify("Failed to update client", "error");
      return;
    }

    notify("Client updated");
  }

  async function deleteClient() {
    if (deleteInput !== "DELETE") {
      notify("Type DELETE to confirm", "error");
      return;
    }

    const res = await fetch(`/api/clients/${client.id}`, { method: "DELETE" });
    if (!res.ok) {
      notify("Unable to delete client", "error");
      return;
    }

    notify("Client deleted");
    window.location.href = "/clients";
  }

  return (
    <Card>
      <CardHeader
        title="Client Overview"
        description="Edit client profile information"
        action={<Button onClick={save}>Save</Button>}
      />
      <CardBody>
        <div className="grid gap-3 md:grid-cols-2">
          <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Full Name" />
          <Input value={form.pan} onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))} placeholder="PAN" />
          <Input
            type="date"
            value={form.dob ?? ""}
            onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value || null }))}
          />
          <Input value={form.mobile ?? ""} onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))} placeholder="Mobile" />
          <Input value={form.email ?? ""} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} placeholder="Email" />
          <Input value={form.address ?? ""} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} placeholder="Address" />
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as Client["category"] }))}
          >
            <option value="Individual">Individual</option>
            <option value="Firm">Firm</option>
            <option value="Company">Company</option>
          </select>
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={String(form.assigned_staff_id ?? "")}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                assigned_staff_id: e.target.value ? Number(e.target.value) : null,
              }))
            }
          >
            <option value="">Unassigned</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={form.active ? "active" : "inactive"}
            onChange={(e) => setForm((p) => ({ ...p, active: e.target.value === "active" }))}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {currentUserRole === "admin" ? (
          <div className="mt-5 flex justify-end">
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete Client
            </Button>
          </div>
        ) : null}

        <Modal open={confirmDelete} title="Confirm Delete" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-muted">This is a soft delete. Type DELETE to confirm.</p>
          <Input className="mt-3" value={deleteInput} onChange={(e) => setDeleteInput(e.target.value)} />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteClient}>
              Confirm Delete
            </Button>
          </div>
        </Modal>
      </CardBody>
    </Card>
  );
}
