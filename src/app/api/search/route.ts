import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRequestUser } from "@/lib/route-auth";

export async function GET(request: Request) {
  const { profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("clients")
    .select("id,name,pan,mobile,assigned_staff_id")
    .is("deleted_at", null)
    .or(`name.ilike.%${q}%,pan.ilike.%${q}%,mobile.ilike.%${q}%`)
    .limit(8);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ results: data });
}
