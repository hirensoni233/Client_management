import { createClient } from "@/lib/supabase/server";

export async function getRequestUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, profile: null };
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id,auth_user_id,email,name,role,active,created_at")
    .eq("auth_user_id", user.id)
    .single();

  return { supabase, profile };
}
