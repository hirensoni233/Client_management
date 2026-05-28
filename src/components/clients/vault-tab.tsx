"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, EyeOff, Pencil, Plus } from "lucide-react";
import type { Client, VaultCredential } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/shared/toast-provider";

function formatDobForAis(dob: string | null, pan: string) {
  if (!dob) return `DDMMYYYY${pan}`;
  const date = new Date(dob);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}${mm}${yyyy}${pan}`;
}

function mask(value?: string) {
  if (!value) return "******";
  return "*".repeat(Math.max(6, value.length));
}

export function VaultTab({
  client,
  credentials,
}: {
  client: Client;
  credentials: VaultCredential[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editType, setEditType] = useState<"IT" | "AIS" | null>(null);
  const [editValue, setEditValue] = useState("");
  const [otherForm, setOtherForm] = useState({ label: "", username: "", password: "" });

  const byType = useMemo(() => {
    return {
      IT: credentials.find((c) => c.type === "IT") ?? null,
      AIS: credentials.find((c) => c.type === "AIS") ?? null,
      OTHER: credentials.filter((c) => c.type === "OTHER"),
    };
  }, [credentials]);

  async function reveal(credentialId: number, field: "password" | "username") {
    const key = `${credentialId}:${field}`;
    if (revealed[key]) {
      setRevealed((prev) => {
        const clone = { ...prev };
        delete clone[key];
        return clone;
      });
      return;
    }

    const res = await fetch("/api/vault/reveal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credentialId, field, clientId: client.id }),
    });

    if (!res.ok) {
      notify("Unable to reveal value", "error");
      return;
    }

    const body = await res.json();
    setRevealed((prev) => ({ ...prev, [key]: body.value }));
  }

  async function copyValue(value: string, context: Record<string, unknown>) {
    await navigator.clipboard.writeText(value);
    await fetch("/api/vault/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: client.id, ...context }),
    });

    window.setTimeout(async () => {
      try {
        await navigator.clipboard.writeText("");
      } catch {
        // ignore clipboard clear failures
      }
    }, 30_000);

    setCopiedKey(String(context.key));
    window.setTimeout(() => setCopiedKey(null), 2000);
  }

  async function copySecret(credentialId: number, field: "password" | "username") {
    const key = `${credentialId}:${field}`;
    let value = revealed[key];

    if (!value) {
      const res = await fetch("/api/vault/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentialId, field, clientId: client.id, source: "copy" }),
      });

      if (!res.ok) {
        notify("Unable to copy value", "error");
        return;
      }

      const body = await res.json();
      value = body.value;
      setRevealed((prev) => ({ ...prev, [key]: value }));
    }

    await copyValue(value, { key, action: "copy_secret", field, credentialId });
    notify("Copied");
  }

  async function savePrimary(type: "IT" | "AIS", password: string) {
    const cleaned = password.trim();
    if (!cleaned) {
      notify("Password is required", "error");
      return;
    }

    const username = type === "AIS" ? formatDobForAis(client.dob, client.pan) : client.pan;

    const res = await fetch("/api/vault/upsert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: client.id,
        type,
        label: type,
        username,
        password: cleaned,
      }),
    });

    if (!res.ok) {
      notify("Failed to save credential", "error");
      return;
    }

    setEditType(null);
    setEditValue("");
    notify(`${type} password saved`);
    router.refresh();
  }

  async function addOther() {
    if (!otherForm.label.trim() || !otherForm.password.trim()) {
      notify("Label and password are required", "error");
      return;
    }

    const res = await fetch("/api/vault/upsert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId: client.id,
        type: "OTHER",
        label: otherForm.label.trim(),
        username: otherForm.username.trim(),
        password: otherForm.password.trim(),
      }),
    });

    if (!res.ok) {
      notify("Unable to save credential", "error");
      return;
    }

    setOtherForm({ label: "", username: "", password: "" });
    notify("Other credential added");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Vault" description="Quick access for PAN and portal passwords" />
      <CardBody className="space-y-3">
        <VaultSection title="Income Tax Portal">
          <div className="grid gap-2 md:grid-cols-[0.9fr_1.4fr]">
            <VaultField
              label="PAN"
              value={client.pan}
              copied={copiedKey === "pan"}
              onCopy={() => copyValue(client.pan, { key: "pan", action: "copy_non_secret" })}
            />
            <EditablePasswordRow
              label="IT Portal Password"
              credential={byType.IT}
              revealed={revealed}
              copiedKey={copiedKey}
              isEditing={editType === "IT"}
              editValue={editValue}
              onEditStart={() => {
                setEditType("IT");
                setEditValue("");
              }}
              onEditCancel={() => {
                setEditType(null);
                setEditValue("");
              }}
              onEditValueChange={setEditValue}
              onEditSave={() => savePrimary("IT", editValue)}
              onReveal={(credentialId) => reveal(credentialId, "password")}
              onCopy={(credentialId) => copySecret(credentialId, "password")}
            />
          </div>

          <EditablePasswordRow
            label="AIS Password"
            credential={byType.AIS}
            revealed={revealed}
            copiedKey={copiedKey}
            isEditing={editType === "AIS"}
            editValue={editValue}
            onEditStart={() => {
              setEditType("AIS");
              setEditValue("");
            }}
            onEditCancel={() => {
              setEditType(null);
              setEditValue("");
            }}
            onEditValueChange={setEditValue}
            onEditSave={() => savePrimary("AIS", editValue)}
            onReveal={(credentialId) => reveal(credentialId, "password")}
            onCopy={(credentialId) => copySecret(credentialId, "password")}
          />
        </VaultSection>

        <VaultSection title="Other / Custom Credentials">
          {byType.OTHER.length === 0 ? (
            <p className="text-sm text-muted">No custom credentials yet.</p>
          ) : (
            <div className="space-y-2">
              {byType.OTHER.map((credential) => (
                <div key={credential.id} className="rounded-lg border border-default p-2.5">
                  <p className="mb-2 text-sm font-semibold">{credential.label ?? "Custom"}</p>
                  <div className="grid gap-2 md:grid-cols-2">
                    <SecretField
                      label="Username"
                      credential={credential}
                      field="username"
                      revealed={revealed}
                      copiedKey={copiedKey}
                      onReveal={reveal}
                      onCopy={copySecret}
                    />
                    <SecretField
                      label="Password"
                      credential={credential}
                      field="password"
                      revealed={revealed}
                      copiedKey={copiedKey}
                      onReveal={reveal}
                      onCopy={copySecret}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-lg border border-dashed border-default p-2.5">
            <p className="mb-2 text-sm font-semibold">Add Other Credential</p>
            <div className="grid gap-2 md:grid-cols-3">
              <Input
                placeholder="Label (e.g. Traces)"
                value={otherForm.label}
                onChange={(e) => setOtherForm((p) => ({ ...p, label: e.target.value }))}
              />
              <Input
                placeholder="Username"
                value={otherForm.username}
                onChange={(e) => setOtherForm((p) => ({ ...p, username: e.target.value }))}
              />
              <Input
                type="password"
                placeholder="Password"
                value={otherForm.password}
                onChange={(e) => setOtherForm((p) => ({ ...p, password: e.target.value }))}
              />
            </div>
            <Button className="mt-2" onClick={addOther}>
              <Plus size={14} className="mr-1.5" />
              Add
            </Button>
          </div>
        </VaultSection>
      </CardBody>
    </Card>
  );
}

function VaultSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-default p-3">
      <h3 className="mb-2 text-sm font-bold">{title}</h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function VaultField({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="grid grid-cols-[110px_1fr_auto] items-center gap-2 rounded-md border border-default p-2">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="truncate text-sm font-semibold">{value}</p>
      <Button variant="outline" size="icon" className="h-11 w-11" onClick={onCopy}>
        {copied ? "OK" : <Copy size={16} />}
      </Button>
    </div>
  );
}

function EditablePasswordRow({
  label,
  credential,
  revealed,
  copiedKey,
  isEditing,
  editValue,
  onEditStart,
  onEditCancel,
  onEditValueChange,
  onEditSave,
  onReveal,
  onCopy,
}: {
  label: string;
  credential: VaultCredential | null;
  revealed: Record<string, string>;
  copiedKey: string | null;
  isEditing: boolean;
  editValue: string;
  onEditStart: () => void;
  onEditCancel: () => void;
  onEditValueChange: (value: string) => void;
  onEditSave: () => void;
  onReveal: (credentialId: number) => void;
  onCopy: (credentialId: number) => void;
}) {
  const key = credential ? `${credential.id}:password` : `${label}-password`;
  const shown = credential ? revealed[key] : undefined;

  return (
    <div className="rounded-md border border-default p-2">
      <div className="grid grid-cols-[130px_1fr_auto_auto_auto] items-center gap-2">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <p className="truncate text-sm font-semibold">{credential ? (shown ?? mask()) : "Not set"}</p>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          onClick={() => credential && onReveal(credential.id)}
          disabled={!credential}
        >
          {shown ? <EyeOff size={16} /> : <Eye size={16} />}
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-11 w-11"
          onClick={() => credential && onCopy(credential.id)}
          disabled={!credential}
        >
          {copiedKey === key ? "OK" : <Copy size={16} />}
        </Button>
        <Button variant="outline" size="sm" className="h-11 px-3" onClick={onEditStart}>
          {credential ? <Pencil size={14} className="mr-1" /> : <Plus size={14} className="mr-1" />}
          {credential ? "Edit" : "Add"}
        </Button>
      </div>

      {isEditing ? (
        <div className="mt-2 grid grid-cols-[1fr_auto_auto] gap-2">
          <Input
            type="password"
            placeholder="Enter password"
            value={editValue}
            onChange={(e) => onEditValueChange(e.target.value)}
          />
          <Button onClick={onEditSave}>Save</Button>
          <Button variant="outline" onClick={onEditCancel}>
            Cancel
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function SecretField({
  label,
  credential,
  field,
  revealed,
  copiedKey,
  onReveal,
  onCopy,
}: {
  label: string;
  credential: VaultCredential | null;
  field: "password" | "username";
  revealed: Record<string, string>;
  copiedKey: string | null;
  onReveal: (credentialId: number, field: "password" | "username") => void;
  onCopy: (credentialId: number, field: "password" | "username") => void;
}) {
  if (!credential) {
    return (
      <div className="grid grid-cols-[110px_1fr] items-center gap-2 rounded-md border border-default p-2">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <p className="text-sm text-muted">Not set</p>
      </div>
    );
  }

  const key = `${credential.id}:${field}`;
  const value = revealed[key];

  return (
    <div className="grid grid-cols-[110px_1fr_auto_auto] items-center gap-2 rounded-md border border-default p-2">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="truncate text-sm font-semibold">{value ? value : mask()}</p>
      <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => onReveal(credential.id, field)}>
        {value ? <EyeOff size={16} /> : <Eye size={16} />}
      </Button>
      <Button variant="outline" size="icon" className="h-11 w-11" onClick={() => onCopy(credential.id, field)}>
        {copiedKey === key ? "OK" : <Copy size={16} />}
      </Button>
    </div>
  );
}
