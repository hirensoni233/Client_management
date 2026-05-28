import { NextResponse } from "next/server";
import { workStatusSchema } from "@/lib/validators";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parse = workStatusSchema.safeParse(body);

  if (!parse.success) {
    return NextResponse.json({ error: parse.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }

  const payload = parse.data;

  const { data: existing } = await supabase
    .from("work_status")
    .select("id")
    .eq("client_id", payload.clientId)
    .eq("ay", payload.ay)
    .maybeSingle();

  const query = existing
    ? supabase
        .from("work_status")
        .update({ status: payload.status, remarks: payload.remarks ?? null, updated_by: profile.id })
        .eq("id", existing.id)
    : supabase.from("work_status").insert({
        client_id: payload.clientId,
        ay: payload.ay,
        status: payload.status,
        remarks: payload.remarks ?? null,
        updated_by: profile.id,
      });

  const { error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("work_status_change", payload.clientId, {
    ay: payload.ay,
    status: payload.status,
  });

  return NextResponse.json({ ok: true });
}
