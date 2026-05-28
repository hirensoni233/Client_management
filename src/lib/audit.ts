import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function createAuditLog(
  action: string,
  clientId?: number | string,
  metadata?: Record<string, unknown>,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userId: number | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("users")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    userId = profile?.id ?? null;
  }

  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerStore.get("x-real-ip") ??
    null;

  const normalizedClientId =
    typeof clientId === "number"
      ? clientId
      : typeof clientId === "string" && /^[0-9]+$/.test(clientId)
        ? Number(clientId)
        : null;

  const { error } = await supabase.from("audit_logs").insert({
    user_id: userId,
    action,
    client_id: normalizedClientId,
    metadata: metadata ?? {},
    ip,
  });

  if (error) {
    console.error("Audit log insert failed:", error.message);
  }
}
