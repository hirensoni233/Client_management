"use client";

import { useMemo, useState } from "react";
import type { AppRole, WorkStatus } from "@/types/database";
import { WORK_STATUS_COLORS } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/shared/toast-provider";

const OPTIONS = [
  "Not Started",
  "Documents Pending",
  "In Progress",
  "Ready for Review",
  "Filed",
  "On Hold",
  "Not Applicable",
] as const;

export function ClientWorkStatusTab({
  clientId,
  ay,
  initialWork,
  userRole,
}: {
  clientId: number;
  ay: string;
  initialWork: WorkStatus[];
  userRole: AppRole;
}) {
  const current = useMemo(() => initialWork.find((item) => item.ay === ay), [initialWork, ay]);
  const [status, setStatus] = useState<(typeof OPTIONS)[number]>(
    (current?.status as (typeof OPTIONS)[number]) ?? "Not Started",
  );
  const [remarks, setRemarks] = useState(current?.remarks ?? "");
  const { notify } = useToast();

  async function save() {
    const res = await fetch("/api/work/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, ay, status, remarks }),
    });

    if (!res.ok) {
      const body = await res.json();
      notify(body.error ?? "Unable to update", "error");
      return;
    }

    notify("Work status updated");
  }

  return (
    <Card>
      <CardHeader title="Work Status" description={`Assessment Year ${ay}`} />
      <CardBody className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="h-10 rounded-lg border border-default bg-[var(--surface)] px-3 text-sm"
            value={status}
            disabled={!userRole}
            onChange={(e) => setStatus(e.target.value as (typeof OPTIONS)[number])}
          >
            {OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <Badge className={WORK_STATUS_COLORS[status]}>{status}</Badge>
        </div>

        <Textarea
          placeholder="Remarks"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />

        <Button onClick={save}>Save Status</Button>
      </CardBody>
    </Card>
  );
}
