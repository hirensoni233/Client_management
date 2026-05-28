import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { createAuditLog } from "@/lib/audit";

const BUCKET = "itr-files";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path, clientId } = await request.json();
  const clientIdNum = Number(clientId);
  if (!Number.isInteger(clientIdNum) || clientIdNum <= 0) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60, {
    download: true,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("itr_download", clientIdNum, { path });

  return NextResponse.json({ url: data.signedUrl });
}
