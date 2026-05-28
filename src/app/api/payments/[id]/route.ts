import { NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paymentId = Number(id);
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return NextResponse.json({ error: "Invalid payment id" }, { status: 400 });
  }

  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const amountDue = Number(body.amountDue ?? 0);
  const amountReceived = Number(body.amountReceived ?? 0);
  const paymentReceived = Boolean(body.paymentReceived);
  const status = paymentReceived ? "Received" : "Pending";

  const { data, error } = await supabase
    .from("payments")
    .update({
      amount_due: amountDue,
      amount_received: amountReceived,
      payment_received: paymentReceived,
      status,
      remarks: body.remarks ?? null,
      updated_by: profile.id,
    })
    .eq("id", paymentId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("payment_updated", data.client_id, {
    paymentId,
    ay: data.ay,
    amountDue,
    amountReceived,
    status,
  });

  return NextResponse.json({ payment: data });
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paymentId = Number(id);
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return NextResponse.json({ error: "Invalid payment id" }, { status: 400 });
  }

  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: current } = await supabase
    .from("payments")
    .select("id,client_id,ay")
    .eq("id", paymentId)
    .maybeSingle();

  const { error } = await supabase.from("payments").delete().eq("id", paymentId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("payment_deleted", current?.client_id, {
    paymentId,
    ay: current?.ay,
  });

  return NextResponse.json({ ok: true });
}
