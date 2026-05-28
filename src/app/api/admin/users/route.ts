import { NextResponse } from "next/server";
import { staffSchema } from "@/lib/validators";
import { getRequestUser } from "@/lib/route-auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parse = staffSchema.safeParse(body);

  if (!parse.success) {
    return NextResponse.json({ error: parse.error.issues[0]?.message ?? "Invalid payload" }, { status: 400 });
  }

  const payload = parse.data;
  const adminClient = getAdminClient();

  const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(payload.email, {
    data: {
      name: payload.name,
      role: payload.role,
    },
  });

  if (inviteError) {
    return NextResponse.json({ error: inviteError.message }, { status: 400 });
  }

  if (!invited.user) {
    return NextResponse.json({ error: "Could not create user" }, { status: 400 });
  }

  const { data: userRow, error } = await supabase
    .from("users")
    .upsert(
      {
        auth_user_id: invited.user.id,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        active: payload.active,
      },
      { onConflict: "auth_user_id" },
    )
    .select("id,auth_user_id,email,name,role,active,created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("staff_created", undefined, { email: payload.email, role: payload.role });

  return NextResponse.json({ user: userRow });
}

export async function PATCH(request: Request) {
  const { supabase, profile } = await getRequestUser();
  if (!profile?.active || profile.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { id, active, role, name, password } = body;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  if (password !== undefined) {
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    const { data: userRow, error: userFetchError } = await supabase
      .from("users")
      .select("id,auth_user_id,email,name,role,active,created_at")
      .eq("id", userId)
      .single();

    if (userFetchError || !userRow?.auth_user_id) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const adminClient = getAdminClient();
    const { error: passwordError } = await adminClient.auth.admin.updateUserById(userRow.auth_user_id, {
      password,
    });

    if (passwordError) {
      return NextResponse.json({ error: passwordError.message }, { status: 400 });
    }

    await createAuditLog("staff_password_reset", undefined, { id: userId });
    return NextResponse.json({ user: userRow });
  }

  const { data, error } = await supabase
    .from("users")
    .update({
      ...(typeof active === "boolean" ? { active } : {}),
      ...(role ? { role } : {}),
      ...(name ? { name } : {}),
    })
    .eq("id", userId)
    .select("id,auth_user_id,email,name,role,active,created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await createAuditLog("staff_updated", undefined, { id: userId, active, role });

  return NextResponse.json({ user: data });
}
