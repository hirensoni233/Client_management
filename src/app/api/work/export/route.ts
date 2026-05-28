import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { getRequestUser } from "@/lib/route-auth";

export async function GET(request: Request) {
  const { profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const ay = searchParams.get("ay");

  if (!ay) {
    return NextResponse.json({ error: "AY is required" }, { status: 400 });
  }

  const supabase = await createClient();

  const [{ data: clients }, { data: statuses }, { data: staff }] = await Promise.all([
    supabase.from("clients").select("id,name,pan,assigned_staff_id").is("deleted_at", null),
    supabase.from("work_status").select("client_id,status,remarks,updated_at").eq("ay", ay),
    supabase.from("users").select("id,name"),
  ]);

  const statusMap = new Map((statuses ?? []).map((s) => [s.client_id, s]));
  const staffMap = new Map((staff ?? []).map((s: any) => [s.id, s.name]));

  const rows = (clients ?? []).map((client: any) => {
    const status = statusMap.get(client.id);
    const normalizedStatus = status?.status === "Filed" ? "Filed" : "Pending";
    return {
      "Client Name": client.name,
      PAN: client.pan,
      "Assigned Staff": staffMap.get(client.assigned_staff_id) ?? "Unassigned",
      "ITR Status": normalizedStatus,
      "Last Updated": status?.updated_at ? new Date(status.updated_at).toLocaleString() : "",
    };
  });

  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(workbook, sheet, `AY ${ay}`);

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="work-status-${ay}.xlsx"`,
    },
  });
}
