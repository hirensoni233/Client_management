import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/route-auth";
import { aySchema } from "@/lib/validators";
import { createAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ay, dueDate } = await request.json();
  const parsedAy = aySchema.safeParse(ay);

  if (!parsedAy.success || !dueDate) {
    return NextResponse.json({ error: "Invalid AY or due date" }, { status: 400 });
  }

  const { error } = await supabase.from("ay_deadlines").upsert(
    {
      ay,
      due_date: dueDate,
      created_by: profile.id,
    },
    { onConflict: "ay" },
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("deadline_set", undefined, { ay, dueDate });

  return NextResponse.json({ ok: true });
}
