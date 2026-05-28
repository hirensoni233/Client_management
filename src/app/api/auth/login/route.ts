import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { clearAttempts, isRateLimited, markFailedAttempt } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerStore.get("x-real-ip") ??
    "unknown";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Try again after 15 minutes." },
      { status: 429 },
    );
  }

  const { email, password } = await request.json();

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    },
  );

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    markFailedAttempt(ip);
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  clearAttempts(ip);
  await createAuditLog("login", undefined, { email });

  return NextResponse.json({ ok: true });
}
