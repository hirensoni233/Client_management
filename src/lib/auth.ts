import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, UserProfile } from "@/types/database";

export async function getCurrentUserProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("auth_user_id", user.id)
    .single<UserProfile>();

  return profile ?? null;
}

export async function requireAuth() {
  const profile = await getCurrentUserProfile();

  if (!profile || !profile.active) {
    redirect("/login");
  }

  return profile;
}

export async function requireRole(roles: AppRole[]) {
  const profile = await requireAuth();
  if (!roles.includes(profile.role)) {
    redirect("/");
  }
  return profile;
}
