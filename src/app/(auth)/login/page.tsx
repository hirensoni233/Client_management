"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const body = await res.json();
      setError(body.error ?? "Invalid credentials");
      setLoading(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={onSubmit} className="surface w-full max-w-md rounded-2xl border border-default p-6">
        <h1 className="text-2xl font-bold">CA Firm Login</h1>
        <p className="mt-1 text-sm text-muted">Sign in with your staff credentials.</p>

        <div className="mt-5 space-y-3">
          <Input
            type="email"
            placeholder="Email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="password"
            placeholder="Password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}

        <Button type="submit" className="mt-4 w-full" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </Button>

        <Link href="/reset-password" className="mt-3 block text-center text-sm text-muted hover:underline">
          Forgot password? Reset via OTP
        </Link>
      </form>
    </main>
  );
}
