"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Password reset email sent. Use OTP flow from Supabase Auth email.");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="surface w-full max-w-md rounded-xl border border-default p-6">
        <h1 className="text-xl font-semibold">Reset Password</h1>
        <p className="mt-1 text-sm text-muted">We will send a secure reset link to your email.</p>

        <Input
          type="email"
          className="mt-4"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Button className="mt-4 w-full" type="submit">
          Send Reset Email
        </Button>

        {message ? <p className="mt-3 text-sm">{message}</p> : null}

        <Link href="/login" className="mt-3 block text-sm text-muted hover:underline">
          Back to login
        </Link>
      </form>
    </main>
  );
}
