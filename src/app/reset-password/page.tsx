"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        setError(err.message);
      } else {
        setDone(true);
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 1200);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="nb-card rounded-[20px] bg-white p-6 sm:p-8 space-y-5">
          <h1 className="font-display text-3xl">Set a new password</h1>
          {done ? (
            <div className="rounded-[14px] border-[2px] border-[#111] bg-[#7BD389] p-4 text-sm font-bold">
              Password updated! Redirecting to your dashboard...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-pw" className="mb-1.5 block text-xs font-bold uppercase">
                  New password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-medium"
                />
              </div>
              {error && (
                <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="nb-btn flex min-h-[52px] w-full items-center justify-center bg-[#FF6B35] px-5 text-base font-bold text-[#111]"
              >
                {loading ? "Saving..." : "Update Password"}
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
