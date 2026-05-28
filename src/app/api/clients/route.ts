import { NextResponse } from "next/server";
import { clientSchema } from "@/lib/validators";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

export async function GET() {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("clients")
    .select("id,name,pan,mobile,email,assigned_staff_id,active,created_at,updated_at,category,dob,address,deleted_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ clients: data });
}

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parse = clientSchema.safeParse(body);
  if (!parse.success) {
    return NextResponse.json({ error: parse.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const payload = parse.data;

  const { data, error } = await supabase
    .from("clients")
    .insert({
      ...payload,
      assigned_staff_id: payload.assigned_staff_id ?? profile.id,
    })
    .select("id,name,pan,mobile,email,assigned_staff_id,active,created_at,updated_at,category,dob,address,deleted_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("client_created", data.id, { pan: data.pan });

  return NextResponse.json({ client: data });
}
