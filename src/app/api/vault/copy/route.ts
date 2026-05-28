import { NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

export async function POST(request: Request) {
  const { profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const clientId = Number(body.clientId);
  if (!Number.isInteger(clientId) || clientId <= 0) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  await createAuditLog("vault_copy", clientId, {
    key: body.key,
    action: body.action,
    field: body.field,
    credentialId: body.credentialId,
  });

  return NextResponse.json({ ok: true });
}
