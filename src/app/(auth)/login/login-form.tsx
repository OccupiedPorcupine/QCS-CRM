"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Supabase surfaces network-level failures (server unreachable, DNS) as a
  // bare "Failed to fetch" — translate that into something actionable.
  function friendlyError(message: string): string {
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      return (
        "Can't reach the auth server. Check your connection, and that the " +
        "Supabase project in .env.local exists and is running."
      );
    }
    return message;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (mode === "sign-in") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setMessage(friendlyError(error.message));
      else router.push("/dashboard");
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setMessage(friendlyError(error.message));
      } else if (data.session) {
        // Email confirmation disabled (e.g. local dev): signed in already.
        router.push("/dashboard");
      } else {
        setMessage("Check your email to confirm your account.");
      }
    }
    setLoading(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl border border-black/10 p-8 dark:border-white/15"
      >
        <h1 className="text-xl font-semibold">QCS Team CRM</h1>
        <p className="text-sm text-black/60 dark:text-white/60">
          {mode === "sign-in" ? "Sign in to your account" : "Create an account"}
        </p>

        <input
          type="email"
          required
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md border border-black/15 px-3 py-2 text-sm dark:border-white/20 dark:bg-transparent"
        />
        <input
          type="password"
          required
          placeholder="Password"
          autoComplete={
            mode === "sign-in" ? "current-password" : "new-password"
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-md border border-black/15 px-3 py-2 text-sm dark:border-white/20 dark:bg-transparent"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {loading
            ? "…"
            : mode === "sign-in"
              ? "Sign in"
              : "Sign up"}
        </button>

        {message && <p className="text-sm text-red-500">{message}</p>}

        <button
          type="button"
          onClick={() =>
            setMode(mode === "sign-in" ? "sign-up" : "sign-in")
          }
          className="w-full text-center text-sm text-black/60 underline dark:text-white/60"
        >
          {mode === "sign-in"
            ? "Need an account? Sign up"
            : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
