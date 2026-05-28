import { NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

const BUCKET = "itr-files";

function detectType(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "PDF";
  if (lower.endsWith(".json")) return "JSON";
  return "Other";
}

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const clientIdRaw = formData.get("clientId") as string | null;
  const ay = formData.get("ay") as string | null;

  if (!file || !clientIdRaw || !ay) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const clientId = Number(clientIdRaw);
  if (!Number.isInteger(clientId) || clientId <= 0) {
    return NextResponse.json({ error: "Invalid client id" }, { status: 400 });
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large" }, { status: 400 });
  }

  const fileName = `${Date.now()}-${file.name.replace(/\s+/g, "-")}`;
  const storagePath = `clients/${clientId}/itr/${ay}/${fileName}`;

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, file, {
    upsert: false,
    contentType: file.type,
  });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 400 });
  }

  const { error: dbError } = await supabase.from("itr_files").insert({
    client_id: clientId,
    ay,
    file_name: file.name,
    file_type: detectType(file.name),
    storage_path: storagePath,
    uploaded_by: profile.id,
    size_bytes: file.size,
  });

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 400 });
  }

  await createAuditLog("itr_upload", clientId, {
    ay,
    file: file.name,
    size: file.size,
  });

  return NextResponse.json({ ok: true });
}
