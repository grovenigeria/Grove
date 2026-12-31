"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ArtSlot } from "@/components/ArtSlot";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { ButtonSpinner } from "@/components/ui/skeleton";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    if (turnstileEnabled && !turnstileToken) {
      setError("Please complete the security check and try again.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          message,
          turnstileToken: turnstileToken || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not send message.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      setSubmitting(false);
    }
  }

  const awaitingTurnstile = turnstileEnabled && !turnstileToken;

  return (
    <div className="min-h-screen bg-[#FFF6E5] text-[#111]">
      <Navbar />
      <main className="py-16 lg:py-24">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 lg:grid-cols-12">
          {/* Friendly Illustrated Side */}
          <div className="space-y-6 lg:col-span-5">
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
              Talk to a real person.
            </h1>
            <p className="text-lg font-medium text-[#111]/80">
              Questions about a payout, a tree, or a payment? Reach us anytime. We reply
              within 1 business day.
            </p>

            <ArtSlot
              src="/Wishes-chat.png"
              alt="Grove support illustration"
              width={600}
              height={600}
              slotName="/Wishes-chat.png"
              bgHex="#A8D8EA"
              className="h-[240px]"
            />

            <div className="flex flex-col gap-3 sm:flex-row">
              {process.env.NEXT_PUBLIC_WHATSAPP_NUMBER && (
                <a
                  href={`https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="nb-btn inline-flex min-h-[52px] flex-1 items-center justify-center bg-[#7BD389] px-5 font-bold text-base font-extrabold text-[#111]"
                >
                  Chat on WhatsApp
                </a>
              )}
              <a
                href="mailto:hello@grove.gifts"
                className="nb-btn inline-flex min-h-[52px] flex-1 items-center justify-center bg-white px-5 font-bold text-base font-extrabold text-[#111]"
              >
                hello@grove.gifts
              </a>
            </div>
          </div>

          {/* Simple Form */}
          <div className="lg:col-span-7">
            <div className="grove-panel bg-white p-6 sm:p-10">
              {sent ? (
                <div className="py-10 text-center space-y-4">
                  <h2 className="font-display text-3xl font-extrabold text-[#111]">
                    Message received
                  </h2>
                  <p className="text-base font-medium text-[#111]/80">
                    Thank you, {name}. We&apos;ll reply to {email} shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setName("");
                      setEmail("");
                      setMessage("");
                    }}
                    className="nb-btn inline-flex min-h-[52px] items-center justify-center bg-[#FF6B35] px-6 font-bold text-base font-extrabold text-[#111]"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label htmlFor="c-name" className="mb-1.5 block text-sm font-bold">
                      Your name
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Tunde"
                      className="nb-input w-full px-4 py-3 text-base font-medium"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="mb-1.5 block text-sm font-bold">
                      Email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="nb-input w-full px-4 py-3 text-base font-medium"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-msg" className="mb-1.5 block text-sm font-bold">
                      How can we help?
                    </label>
                    <textarea
                      id="c-msg"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us what you need..."
                      className="nb-input w-full px-4 py-3 text-base font-medium"
                    />
                  </div>
                  <TurnstileWidget
                    onVerify={(token) => {
                      setTurnstileToken(token);
                      if (token) setError(null);
                    }}
                    onExpire={() => setError("Security check expired, please try again.")}
                    onError={() => setError("Security check expired, please try again.")}
                    size="flexible"
                    resetKey={turnstileResetKey}
                  />
                  {error && (
                    <div className="rounded-[14px] border-[2px] border-[#111] bg-[#FF6B35]/20 p-3 text-xs font-bold">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={submitting || awaitingTurnstile}
                    className="nb-btn flex min-h-[52px] w-full items-center justify-center gap-2 bg-[#FF6B35] px-6 font-bold text-base text-[#111]"
                  >
                    {(submitting || awaitingTurnstile) && <ButtonSpinner />}
                    <span>
                      {submitting
                        ? "Sending..."
                        : awaitingTurnstile
                          ? "Verifying..."
                          : "Send message"}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
