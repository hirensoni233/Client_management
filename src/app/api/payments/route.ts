import { NextResponse } from "next/server";
import { paymentSchema } from "@/lib/validators";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }

  const payload = parsed.data;
  const status = payload.paymentReceived ? "Received" : "Pending";

  const { data, error } = await supabase
    .from("payments")
    .insert({
      client_id: payload.clientId,
      ay: payload.ay,
      amount_due: payload.amountDue,
      amount_received: payload.amountReceived,
      payment_received: payload.paymentReceived,
      status,
      remarks: payload.remarks ?? null,
      is_manual: payload.isManual,
      created_by: profile.id,
      updated_by: profile.id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("payment_created", payload.clientId, {
    ay: payload.ay,
    amountDue: payload.amountDue,
    amountReceived: payload.amountReceived,
    status,
  });

  return NextResponse.json({ payment: data });
}
