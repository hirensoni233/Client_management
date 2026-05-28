import { NextResponse } from "next/server";
import Papa from "papaparse";
import { panSchema } from "@/lib/validators";
import { getRequestUser } from "@/lib/route-auth";
import { createAuditLog } from "@/lib/audit";

interface ImportRow {
  name: string;
  pan: string;
  mobile?: string;
  email?: string;
  category?: "Individual" | "Firm" | "Company";
}

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "CSV file is required" }, { status: 400 });
  }

  const content = await file.text();
  const parsed = Papa.parse<ImportRow>(content, { header: true, skipEmptyLines: true });

  if (parsed.errors.length > 0) {
    return NextResponse.json({ error: parsed.errors[0].message }, { status: 400 });
  }

  const rows = parsed.data.map((row) => ({
    name: row.name?.trim(),
    pan: row.pan?.trim().toUpperCase(),
    mobile: row.mobile?.trim() || null,
    email: row.email?.trim() || null,
    category: row.category ?? "Individual",
  }));

  for (const row of rows) {
    const validPan = panSchema.safeParse(row.pan);
    if (!validPan.success) {
      return NextResponse.json({ error: `Invalid PAN: ${row.pan}` }, { status: 400 });
    }
  }

  const { error } = await supabase.from("clients").insert(
    rows.map((row) => ({
      name: row.name,
      pan: row.pan,
      mobile: row.mobile,
      email: row.email,
      category: row.category,
      assigned_staff_id: profile.id,
      active: true,
    })),
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("clients_imported", undefined, { count: rows.length });

  return NextResponse.json({ ok: true, imported: rows.length });
}
