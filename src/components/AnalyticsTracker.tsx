"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";

function getSessionId(): string {
  if (typeof window === "undefined") return "server-session";
  const key = "grove_anon_sid";
  let sid = window.sessionStorage.getItem(key);
  if (!sid) {
    sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, sid);
  }
  return sid;
}

function getSurface(path: string): "gift_link" | "marketing" | "app" {
  if (
    path === "/" ||
    path.startsWith("/how-it-works") ||
    path.startsWith("/features") ||
    path.startsWith("/for-") ||
    path.startsWith("/security") ||
    path.startsWith("/pricing") ||
    path.startsWith("/faq") ||
    path.startsWith("/about") ||
    path.startsWith("/contact") ||
    path.startsWith("/help") ||
    path.startsWith("/terms") ||
    path.startsWith("/privacy") ||
    path.startsWith("/refund-policy") ||
    path.startsWith("/community-guidelines")
  ) {
    return "marketing";
  }
  if (
    path.startsWith("/dashboard") ||
    path.startsWith("/new") ||
    path.startsWith("/admin") ||
    path.startsWith("/signin") ||
    path.startsWith("/login")
  ) {
    return "app";
  }
  return "gift_link";
}

export function AnalyticsTracker() {
  const pathname = usePathname() || "/";

  useEffect(() => {
    const sid = getSessionId();
    const surface = getSurface(pathname);

    fetch("/api/telemetry/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "page_view",
        sessionId: sid,
        path: pathname,
      }),
      keepalive: true,
    }).catch(() => {});

    const sendPing = () => {
      if (document.visibilityState === "hidden") return;
      fetch("/api/telemetry/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sid, path: pathname, surface }),
        keepalive: true,
      }).catch(() => {});
    };

    sendPing();
    const id = setInterval(sendPing, 30_000);
    return () => clearInterval(id);
  }, [pathname]);

  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
