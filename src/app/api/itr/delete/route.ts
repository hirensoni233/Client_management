import { NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { getRequestUser } from "@/lib/route-auth";

const BUCKET = "itr-files";

export async function DELETE(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { fileId } = await request.json();
  const fileIdNum = Number(fileId);
  if (!Number.isInteger(fileIdNum) || fileIdNum <= 0) {
    return NextResponse.json({ error: "Invalid file id" }, { status: 400 });
  }

  const { data: file, error } = await supabase
    .from("itr_files")
    .select("id,client_id,storage_path,file_name")
    .eq("id", fileIdNum)
    .single();

  if (error || !file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.storage_path]);
  if (storageError) {
    return NextResponse.json({ error: storageError.message }, { status: 400 });
  }

  const { error: deleteError } = await supabase.from("itr_files").delete().eq("id", fileIdNum);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 400 });
  }

  await createAuditLog("itr_delete", file.client_id, {
    fileId,
    file: file.file_name,
  });

  return NextResponse.json({ ok: true });
}
