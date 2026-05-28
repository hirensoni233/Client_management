import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { createAuditLog } from "@/lib/audit";

export async function PATCH(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid settings id" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("system_settings")
    .update({
      firm_name: body.firm_name,
      logo_url: body.logo_url,
      financial_year_start_month: body.financial_year_start_month,
      allow_staff_all_clients: body.allow_staff_all_clients,
      enforce_mfa: body.enforce_mfa,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("settings_updated", undefined, { id });

  return NextResponse.json({ settings: data });
}
