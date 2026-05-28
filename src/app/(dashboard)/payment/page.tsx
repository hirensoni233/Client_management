import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentAy } from "@/lib/utils";
import { PaymentManagementView } from "@/components/payment/payment-management-view";

export default async function PaymentPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const defaultAy = getCurrentAy();

  const [{ data: clients }, { data: staff }, { data: filedStatuses }, { data: existingPayments }] =
    await Promise.all([
      supabase
        .from("clients")
        .select("id,name,pan,assigned_staff_id")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase.from("users").select("id,auth_user_id,name,email,role,active,created_at").eq("active", true),
      supabase
        .from("work_status")
        .select("client_id,ay")
        .eq("status", "Filed"),
      supabase
        .from("payments")
        .select("id,client_id,ay,amount_due,amount_received,payment_received,status,remarks,is_manual,created_by,updated_by,created_at,updated_at"),
    ]);

  const existingKey = new Set((existingPayments ?? []).map((p) => `${p.client_id}:${p.ay}`));
  const missing = (filedStatuses ?? [])
    .filter((w) => !existingKey.has(`${w.client_id}:${w.ay}`))
    .map((w) => ({
      client_id: w.client_id,
      ay: w.ay,
      amount_due: 0,
      amount_received: 0,
      payment_received: false,
      status: "Pending",
      remarks: "Auto-created from Filed ITR status",
      is_manual: false,
    }));

  if (missing.length > 0) {
    await supabase.from("payments").insert(missing);
  }

  const { data: paymentRows } = await supabase
    .from("payments")
    .select("id,client_id,ay,amount_due,amount_received,payment_received,status,remarks,is_manual,created_by,updated_by,created_at,updated_at")
    .order("updated_at", { ascending: false });

  const clientMap = new Map((clients ?? []).map((c) => [c.id, c]));

  const paymentsForView = (paymentRows ?? []).map((payment) => {
    const client = clientMap.get(payment.client_id);
    return {
      ...payment,
      client_name: client?.name ?? `Client #${payment.client_id}`,
      pan: client?.pan ?? "-",
      assigned_staff_id: client?.assigned_staff_id ?? null,
    };
  });

  return (
    <PaymentManagementView
      initialPayments={paymentsForView as any}
      clients={(clients ?? []) as any}
      staff={(staff ?? []) as any}
      defaultAy={defaultAy}
    />
  );
}
