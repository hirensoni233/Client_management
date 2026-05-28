import { NextResponse } from "next/server";
import { decryptSecret } from "@/lib/crypto";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

function decryptUsernameEnvelope(value: string) {
  const parts = value.split("::");
  if (parts.length !== 3) {
    throw new Error("Malformed username payload");
  }

  return decryptSecret({ ciphertext: parts[0], iv: parts[1], authTag: parts[2] });
}

export async function POST(request: Request) {
  const { profile, supabase } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const credentialId = Number(body.credentialId);
  const field = body.field as "username" | "password";
  const clientId = Number(body.clientId);

  if (!Number.isInteger(credentialId) || credentialId <= 0 || !Number.isInteger(clientId) || clientId <= 0) {
    return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
  }

  const { data: credential, error } = await supabase
    .from("vault_credentials")
    .select("id,client_id,type,label,username_encrypted,password_encrypted,iv,auth_tag")
    .eq("id", credentialId)
    .eq("client_id", clientId)
    .single();

  if (error || !credential) {
    return NextResponse.json({ error: "Credential not found" }, { status: 404 });
  }

  const encrypted = field === "username" ? credential.username_encrypted : credential.password_encrypted;
  if (!encrypted) {
    return NextResponse.json({ error: "No value set" }, { status: 404 });
  }

  const value =
    field === "username"
      ? decryptUsernameEnvelope(encrypted)
      : decryptSecret({
          ciphertext: encrypted,
          iv: credential.iv,
          authTag: credential.auth_tag,
        });

  await createAuditLog("vault_reveal", credential.client_id, {
    credentialId,
    field,
    source: body.source ?? "toggle",
  });

  return NextResponse.json({ value });
}
