"use client";

import { useMemo, useState } from "react";
import { Download, Eye, FileJson, FileText, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import type { AppRole, ItrFile, WorkStatus } from "@/types/database";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataCell, DataRow, DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/utils";
import { useToast } from "@/components/shared/toast-provider";

export function ItrFilesTab({
  clientId,
  files,
  userRole,
  workStatuses,
}: {
  clientId: number;
  files: ItrFile[];
  userRole: AppRole;
  workStatuses: WorkStatus[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [selectedAy, setSelectedAy] = useState(files[0]?.ay ?? "2025-26");
  const [newAy, setNewAy] = useState("");
  const [uploading, setUploading] = useState(false);
  const [filedLoading, setFiledLoading] = useState(false);
  const [preview, setPreview] = useState<{ type: string; url: string; name: string } | null>(null);

  const ayOptions = useMemo(() => {
    const set = new Set(files.map((file) => file.ay));
    workStatuses.forEach((status) => set.add(status.ay));
    if (selectedAy) set.add(selectedAy);
    return [...set].sort().reverse();
  }, [files, workStatuses, selectedAy]);

  const isFiledForSelectedAy =
    workStatuses.find((status) => status.ay === selectedAy)?.status === "Filed";

  async function onUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      notify("File must be 10MB or smaller", "error");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("clientId", String(clientId));
    formData.append("ay", selectedAy);

    const res = await fetch("/api/itr/upload", {
      method: "POST",
      body: formData,
    });

    setUploading(false);

    if (!res.ok) {
      const body = await res.json();
      notify(body.error ?? "Upload failed", "error");
      return;
    }

    notify("File uploaded");
    router.refresh();
  }

  async function getSignedUrl(file: ItrFile, mode: "download" | "preview") {
    const endpoint = mode === "download" ? "/api/files/signed-download" : "/api/files/signed-preview";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: file.storage_path, clientId }),
    });

    if (!res.ok) {
      notify("Unable to generate file URL", "error");
      return null;
    }

    const body = await res.json();
    return body.url as string;
  }

  async function previewFile(file: ItrFile) {
    const url = await getSignedUrl(file, "preview");
    if (!url) return;
    setPreview({ type: file.file_type, url, name: file.file_name });
  }

  async function downloadFile(file: ItrFile) {
    const url = await getSignedUrl(file, "download");
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function deleteFile(fileId: number) {
    const confirmText = prompt("Type DELETE to remove this file");
    if (confirmText !== "DELETE") return;

    const res = await fetch("/api/itr/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId }),
    });

    if (!res.ok) {
      notify("Unable to delete file", "error");
      return;
    }

    notify("File deleted");
    router.refresh();
  }

  async function toggleFiled(checked: boolean) {
    setFiledLoading(true);
    const res = await fetch("/api/work/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        ay: selectedAy,
        status: checked ? "Filed" : "Not Started",
        remarks: null,
      }),
    });
    setFiledLoading(false);

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      notify(body.error ?? "Unable to update filing status", "error");
      return;
    }

    notify(checked ? `Marked ${selectedAy} as Filed` : `Marked ${selectedAy} as Pending`);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="ITR Files" description="Upload and manage AY folder documents" />
      <CardBody className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={selectedAy}
            onChange={(e) => setSelectedAy(e.target.value)}
          >
            {ayOptions.map((ay) => (
              <option key={ay} value={ay}>
                AY {ay}
              </option>
            ))}
          </select>
          <Input
            placeholder="Add AY e.g. 2026-27"
            value={newAy}
            onChange={(e) => setNewAy(e.target.value)}
            className="max-w-44"
          />
          <Button
            variant="outline"
            onClick={() => {
              if (/^\d{4}-\d{2}$/.test(newAy)) {
                setSelectedAy(newAy);
                setNewAy("");
              }
            }}
          >
            Add AY Folder
          </Button>
          <label className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]">
            <Upload size={14} className="mr-2" />
            {uploading ? "Uploading..." : "Upload File"}
            <input type="file" className="hidden" onChange={onUpload} />
          </label>
          <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-default px-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={isFiledForSelectedAy}
              disabled={filedLoading}
              onChange={(e) => toggleFiled(e.target.checked)}
            />
            {filedLoading ? "Saving..." : `Filed for AY ${selectedAy}`}
          </label>
        </div>

        <DataTable
          headers={[
            "File Name",
            "Type",
            "Upload Date",
            "Uploaded By",
            "Size",
            "Download",
            "Preview",
            "Delete",
          ]}
        >
          {files
            .filter((file) => file.ay === selectedAy)
            .map((file) => (
              <DataRow key={file.id}>
                <DataCell>{file.file_name}</DataCell>
                <DataCell>
                  <Badge className="bg-slate-100 text-slate-800">{file.file_type}</Badge>
                </DataCell>
                <DataCell>{new Date(file.created_at).toLocaleString()}</DataCell>
                <DataCell>{file.uploaded_by ?? "-"}</DataCell>
                <DataCell>{formatBytes(file.size_bytes ?? 0)}</DataCell>
                <DataCell>
                  <Button variant="outline" size="icon" onClick={() => downloadFile(file)}>
                    <Download size={16} />
                  </Button>
                </DataCell>
                <DataCell>
                  <Button variant="outline" size="icon" onClick={() => previewFile(file)}>
                    <Eye size={16} />
                  </Button>
                </DataCell>
                <DataCell>
                  {userRole === "admin" ? (
                    <Button variant="outline" size="icon" onClick={() => deleteFile(file.id)}>
                      <Trash2 size={16} />
                    </Button>
                  ) : (
                    "-"
                  )}
                </DataCell>
              </DataRow>
            ))}
        </DataTable>

        {files.filter((file) => file.ay === selectedAy).length === 0 ? (
          <p className="rounded-lg border border-dashed border-default p-4 text-sm text-muted">
            No ITR files yet - upload the first one.
          </p>
        ) : null}
      </CardBody>

      <Modal open={!!preview} title={preview?.name ?? "Preview"} onClose={() => setPreview(null)}>
        {preview?.type === "JSON" ? (
          <iframe src={preview.url} className="h-[70vh] w-full rounded-lg border" />
        ) : preview?.type === "PDF" ? (
          <iframe src={preview.url} className="h-[70vh] w-full rounded-lg border" />
        ) : (
          <a href={preview?.url} target="_blank" rel="noreferrer" className="text-[var(--primary)] underline">
            Open file in new tab
          </a>
        )}
      </Modal>
    </Card>
  );
}
