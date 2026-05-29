"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseError(value: unknown): string | null {
  if (isRecord(value) && typeof value.error === "string") {
    return value.error;
  }

  return null;
}

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ password })
      });

      const payload: unknown = await response.json();

      if (!response.ok) {
        throw new Error(responseError(payload) ?? "Incorrect password");
      }

      router.push("/");
    } catch {
      setError("Incorrect password. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-white p-8">
      <form onSubmit={(event) => void handleSubmit(event)} className="w-full max-w-[400px] rounded-lg border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-brand">LexAI</h1>
        <p className="mt-2 text-sm text-slate-500">Understand what you sign</p>
        <div className="mt-8">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            className="h-11 w-full rounded-lg border border-slate-300 px-4 text-sm text-brand outline-none transition-colors duration-150 ease-in-out placeholder:text-slate-400 focus:border-brand"
          />
          {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="mt-5 h-10 w-full rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors duration-150 ease-in-out hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading ? "Checking..." : "Continue"}
        </button>
      </form>
    </main>
  );
}
