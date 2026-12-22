"use client";

export type HapticPatternName =
  | "tap"
  | "giftSent"
  | "giftConfirmed"
  | "stageGrowth"
  | "error";

const PATTERNS: Record<HapticPatternName, number | number[]> = {
  tap: 10,
  giftSent: [20, 40, 20],
  giftConfirmed: [30, 50, 30, 50, 80],
  stageGrowth: [20, 30, 20, 30, 20, 30, 120],
  error: [60],
};

const STORAGE_KEY = "grove_haptics_enabled";

export function isHapticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function tryIosSwitchHaptic(): void {
  try {
    const label = document.createElement("label");
    label.style.position = "fixed";
    label.style.opacity = "0";
    label.style.pointerEvents = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    label.remove();
  } catch {
    // Silently ignore if unsupported
  }
}

export function triggerHaptic(pattern: HapticPatternName): void {
  if (typeof window === "undefined") return;
  if (!isHapticsEnabled()) return;

  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(PATTERNS[pattern]);
      return;
    }
    const isIos = /iPad|iPhone|iPod/i.test(navigator.userAgent || "");
    if (isIos) {
      tryIosSwitchHaptic();
    }
  } catch {
    // Never throw from haptics
  }
}
