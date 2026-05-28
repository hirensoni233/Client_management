import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { getRequestUser } from "@/lib/route-auth";
import { vaultUpsertSchema } from "@/lib/validators";
import { createAuditLog } from "@/lib/audit";

function packEncrypted(value: string) {
  const encrypted = encryptSecret(value);
  return `${encrypted.ciphertext}::${encrypted.iv}::${encrypted.authTag}`;
}

export async function POST(request: Request) {
  const { profile, supabase } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parse = vaultUpsertSchema.safeParse(body);

  if (!parse.success) {
    return NextResponse.json({ error: parse.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }

  const payload = parse.data;
  const encryptedPassword = encryptSecret(payload.password);

  const usernameEnvelope = payload.username ? packEncrypted(payload.username) : null;

  const { data: existing } = await supabase
    .from("vault_credentials")
    .select("id")
    .eq("client_id", payload.clientId)
    .eq("type", payload.type)
    .maybeSingle();

  const basePayload = {
    client_id: payload.clientId,
    type: payload.type,
    label: payload.label ?? null,
    username_encrypted: usernameEnvelope,
    password_encrypted: encryptedPassword.ciphertext,
    iv: encryptedPassword.iv,
    auth_tag: encryptedPassword.authTag,
    created_by: profile.id,
    updated_at: new Date().toISOString(),
  };

  const query = existing
    ? supabase.from("vault_credentials").update(basePayload).eq("id", existing.id)
    : supabase.from("vault_credentials").insert(basePayload);

  const { error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("vault_update", payload.clientId, {
    type: payload.type,
    label: payload.label,
  });

  return NextResponse.json({ ok: true });
}
