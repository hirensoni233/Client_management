"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Client, PaymentRecord, UserProfile } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/shared/toast-provider";

type PaymentViewRecord = PaymentRecord & {
  client_name: string;
  pan: string;
  assigned_staff_id: number | null;
};

export function PaymentManagementView({
  initialPayments,
  clients,
  staff,
  defaultAy,
}: {
  initialPayments: PaymentViewRecord[];
  clients: Pick<Client, "id" | "name" | "pan" | "assigned_staff_id">[];
  staff: UserProfile[];
  defaultAy: string;
}) {
  const router = useRouter();
  const { notify } = useToast();

  const [payments, setPayments] = useState(initialPayments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");
  const [ayFilter, setAyFilter] = useState(defaultAy);
  const [openAdd, setOpenAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    clientId: "",
    ay: defaultAy,
    amountDue: "",
    amountReceived: "",
    paymentReceived: false,
    remarks: "",
  });
  const [drafts, setDrafts] = useState<Record<number, { amountDue: string; amountReceived: string; paymentReceived: boolean; remarks: string }>>({});

  const ayOptions = useMemo(() => {
    const set = new Set(payments.map((p) => p.ay));
    set.add(defaultAy);
    return [...set].sort().reverse();
  }, [payments, defaultAy]);

  const rows = useMemo(() => {
    return payments.filter((p) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q || p.client_name.toLowerCase().includes(q) || p.pan.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesStaff = staffFilter === "all" || String(p.assigned_staff_id ?? "") === String(staffFilter);
      const matchesAy = ayFilter === "all" || p.ay === ayFilter;
      return matchesSearch && matchesStatus && matchesStaff && matchesAy;
    });
  }, [payments, search, statusFilter, staffFilter, ayFilter]);

  const summary = useMemo(() => {
    const totalDue = rows.reduce((sum, row) => sum + Number(row.amount_due ?? 0), 0);
    const totalReceived = rows.reduce((sum, row) => sum + Number(row.amount_received ?? 0), 0);
    const pendingCount = rows.filter((row) => row.status === "Pending").length;
    const receivedCount = rows.filter((row) => row.status === "Received").length;
    return {
      totalDue,
      totalReceived,
      balance: totalDue - totalReceived,
      pendingCount,
      receivedCount,
    };
  }, [rows]);

  function getDraft(row: PaymentViewRecord) {
    return (
      drafts[row.id] ?? {
        amountDue: String(row.amount_due ?? 0),
        amountReceived: String(row.amount_received ?? 0),
        paymentReceived: row.payment_received,
        remarks: row.remarks ?? "",
      }
    );
  }

  function setDraft(rowId: number, patch: Partial<{ amountDue: string; amountReceived: string; paymentReceived: boolean; remarks: string }>) {
    setDrafts((prev) => {
      const current = prev[rowId] ?? { amountDue: "0", amountReceived: "0", paymentReceived: false, remarks: "" };
      return { ...prev, [rowId]: { ...current, ...patch } };
    });
  }

  async function saveRow(row: PaymentViewRecord) {
    const draft = getDraft(row);
    const res = await fetch(`/api/payments/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amountDue: Number(draft.amountDue || 0),
        amountReceived: Number(draft.amountReceived || 0),
        paymentReceived: draft.paymentReceived,
        remarks: draft.remarks,
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Unable to save payment", "error");
      return;
    }

    notify("Payment updated");
    router.refresh();
  }

  async function deleteRow(row: PaymentViewRecord) {
    const confirmText = prompt(`Type DELETE to remove payment for ${row.client_name} (${row.ay})`);
    if (confirmText !== "DELETE") return;

    const res = await fetch(`/api/payments/${row.id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Unable to delete", "error");
      return;
    }

    setPayments((prev) => prev.filter((p) => p.id !== row.id));
    notify("Payment deleted");
  }

  async function addPayment() {
    if (!addForm.clientId) {
      notify("Select a client", "error");
      return;
    }

    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: Number(addForm.clientId),
        ay: addForm.ay,
        amountDue: Number(addForm.amountDue || 0),
        amountReceived: Number(addForm.amountReceived || 0),
        paymentReceived: addForm.paymentReceived,
        remarks: addForm.remarks,
        isManual: true,
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Unable to create payment", "error");
      return;
    }

    setOpenAdd(false);
    setAddForm({ clientId: "", ay: defaultAy, amountDue: "", amountReceived: "", paymentReceived: false, remarks: "" });
    notify("Payment record added");
    router.refresh();
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Payment Management</h1>
          <p className="text-sm text-muted">Track pending and received client payments by AY</p>
        </div>
        <Button onClick={() => setOpenAdd(true)}>
          <Plus size={16} className="mr-2" />
          Add Payment
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        <Metric title="Total Due" value={summary.totalDue} currency />
        <Metric title="Total Received" value={summary.totalReceived} currency />
        <Metric title="Balance" value={summary.balance} currency />
        <Metric title="Pending" value={summary.pendingCount} />
        <Metric title="Received" value={summary.receivedCount} />
      </div>

      <Card>
        <CardBody className="space-y-3">
          <div className="grid gap-2 md:grid-cols-4">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by client / PAN"
                className="pl-9"
              />
            </div>

            <select
              className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Received">Received</option>
            </select>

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
              value={ayFilter}
              onChange={(e) => setAyFilter(e.target.value)}
            >
              <option value="all">All AY</option>
              {ayOptions.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            headers={[
              "Client",
              "PAN",
              "AY",
              "Staff",
              "Due",
              "Received",
              "Balance",
              "Received?",
              "Status",
              "Remarks",
              "Actions",
            ]}
          >
            {rows.map((row) => {
              const draft = getDraft(row);
              const balance = Number(draft.amountDue || 0) - Number(draft.amountReceived || 0);
              return (
                <DataRow key={row.id}>
                  <DataCell>
                    <Link href={`/clients/${row.client_id}?tab=itr`} className="font-semibold text-[var(--primary)] hover:underline">
                      {row.client_name}
                    </Link>
                  </DataCell>
                  <DataCell>{row.pan}</DataCell>
                  <DataCell>{row.ay}</DataCell>
                  <DataCell>{staff.find((s) => s.id === row.assigned_staff_id)?.name ?? "Unassigned"}</DataCell>
                  <DataCell>
                    <Input
                      type="number"
                      min={0}
                      value={draft.amountDue}
                      onChange={(e) => setDraft(row.id, { amountDue: e.target.value })}
                    />
                  </DataCell>
                  <DataCell>
                    <Input
                      type="number"
                      min={0}
                      value={draft.amountReceived}
                      onChange={(e) => setDraft(row.id, { amountReceived: e.target.value })}
                    />
                  </DataCell>
                  <DataCell>{"\u20B9"} {balance.toLocaleString("en-IN")}</DataCell>
                  <DataCell>
                    <input
                      type="checkbox"
                      checked={draft.paymentReceived}
                      onChange={(e) => setDraft(row.id, { paymentReceived: e.target.checked })}
                    />
                  </DataCell>
                  <DataCell>
                    <Badge className={draft.paymentReceived ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>
                      {draft.paymentReceived ? "Received" : "Pending"}
                    </Badge>
                  </DataCell>
                  <DataCell>
                    <Input
                      value={draft.remarks}
                      onChange={(e) => setDraft(row.id, { remarks: e.target.value })}
                      placeholder="Remarks"
                    />
                  </DataCell>
                  <DataCell>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => saveRow(row)}>
                        Save
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => deleteRow(row)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </DataCell>
                </DataRow>
              );
            })}
          </DataTable>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-default p-4 text-sm text-muted">
              No payment records match the current filters.
            </p>
          ) : null}
        </CardBody>
      </Card>

      <Modal open={openAdd} title="Add Payment" onClose={() => setOpenAdd(false)}>
        <div className="space-y-3">
          <select
            className="h-10 w-full rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={addForm.clientId}
            onChange={(e) => setAddForm((p) => ({ ...p, clientId: e.target.value }))}
          >
            <option value="">Select Client</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name} ({client.pan})
              </option>
            ))}
          </select>

          <div className="grid gap-2 md:grid-cols-3">
            <Input
              value={addForm.ay}
              placeholder="AY (e.g. 2026-27)"
              onChange={(e) => setAddForm((p) => ({ ...p, ay: e.target.value }))}
            />
            <Input
              type="number"
              min={0}
              value={addForm.amountDue}
              placeholder="Amount Due"
              onChange={(e) => setAddForm((p) => ({ ...p, amountDue: e.target.value }))}
            />
            <Input
              type="number"
              min={0}
              value={addForm.amountReceived}
              placeholder="Amount Received"
              onChange={(e) => setAddForm((p) => ({ ...p, amountReceived: e.target.value }))}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={addForm.paymentReceived}
              onChange={(e) => setAddForm((p) => ({ ...p, paymentReceived: e.target.checked }))}
            />
            Payment Received
          </label>

          <Input
            value={addForm.remarks}
            placeholder="Remarks"
            onChange={(e) => setAddForm((p) => ({ ...p, remarks: e.target.value }))}
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)}>
              Cancel
            </Button>
            <Button onClick={addPayment}>Add Payment</Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function Metric({ title, value, currency }: { title: string; value: number; currency?: boolean }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted">{title}</p>
        <p className="mt-1 text-xl font-bold">{currency ? `\u20B9 ${value.toLocaleString("en-IN")}` : value}</p>
      </CardBody>
    </Card>
  );
}
