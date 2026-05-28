import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";

export async function POST() {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase.from("notifications").delete().eq("user_id", profile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
