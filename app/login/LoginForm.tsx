"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserId } from "@/lib/db";

export default function LoginForm({ names }: { names: Record<UserId, string> }) {
  const router = useRouter();
  const [user, setUser] = useState<UserId>("matt");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ user, password }),
    });
    setBusy(false);
    if (res.ok) router.replace("/");
    else setErr((await res.json().catch(() => ({}))).error ?? "Login failed");
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm card p-6">
        <h1 className="text-2xl font-bold text-brand mb-1">Splitwiser</h1>
        <p className="text-muted text-sm mb-6">Sign in to continue.</p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <div className="label mb-2">I am</div>
            <div className="grid grid-cols-2 gap-2">
              {(["matt", "becky"] as const).map(u => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUser(u)}
                  className={`btn ${user === u ? "bg-brand text-white" : "btn-outline"}`}
                >
                  {names[u]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pw">Shared password</label>
            <input
              id="pw"
              type="password"
              autoFocus
              className="input mt-1"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>
          {err && <div className="text-sm text-owe">{err}</div>}
          <button type="submit" disabled={busy || !password} className="btn-primary w-full">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
