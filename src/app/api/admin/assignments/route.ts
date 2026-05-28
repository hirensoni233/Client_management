import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { createAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId, staffId } = await request.json();
  const clientIdNum = Number(clientId);
  const staffIdNum = staffId === null ? null : Number(staffId);

  if (!Number.isInteger(clientIdNum) || clientIdNum <= 0) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }
  if (staffIdNum !== null && (!Number.isInteger(staffIdNum) || staffIdNum <= 0)) {
    return NextResponse.json({ error: "Invalid staff id" }, { status: 400 });
  }

  const { error } = await supabase
    .from("clients")
    .update({ assigned_staff_id: staffIdNum })
    .eq("id", clientIdNum);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("client_assignment_changed", clientIdNum, { staffId: staffIdNum });

  return NextResponse.json({ ok: true });
}
