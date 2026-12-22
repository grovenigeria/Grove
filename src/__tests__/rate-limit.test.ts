import { describe, expect, it } from "vitest";
import {
  formatRetryAfterMinutes,
  rateLimitSliding,
  resolveClientIp,
} from "@/lib/rate-limit";
import {
  getGiftInitIpLimit,
  getGiftInitIpTreeLimit,
  getGiftInitWindowSec,
} from "@/lib/env";

describe("rate-limit IP resolution & isolation", () => {
  it("extracts the first IP from x-forwarded-for and falls back to x-real-ip", () => {
    const h1 = new Headers({ "x-forwarded-for": "198.51.100.10, 10.0.0.1" });
    const r1 = resolveClientIp(h1);
    expect(r1.ip).toBe("198.51.100.10");
    expect(r1.isFallback).toBe(false);
    expect(r1.rateLimitSubject).not.toContain("198.51.100.10");

    const h2 = new Headers({ "x-real-ip": "203.0.113.42" });
    const r2 = resolveClientIp(h2);
    expect(r2.ip).toBe("203.0.113.42");
    expect(r2.isFallback).toBe(false);
    expect(r2.rateLimitSubject).not.toBe(r1.rateLimitSubject);
  });

  it("gives two different IPs separate rate-limit counters", async () => {
    const ipA = resolveClientIp(new Headers({ "x-forwarded-for": "198.51.100.1" }));
    const ipB = resolveClientIp(new Headers({ "x-forwarded-for": "198.51.100.2" }));

    const keyA = `test:gifts:init:ip:${ipA.rateLimitSubject}:${Date.now()}`;
    const keyB = `test:gifts:init:ip:${ipB.rateLimitSubject}:${Date.now()}`;

    // Exhaust ipA's limit of 2
    expect((await rateLimitSliding(keyA, 2, 600)).allowed).toBe(true);
    expect((await rateLimitSliding(keyA, 2, 600)).allowed).toBe(true);
    expect((await rateLimitSliding(keyA, 2, 600)).allowed).toBe(false);

    // ipB remains completely unaffected
    expect((await rateLimitSliding(keyB, 2, 600)).allowed).toBe(true);
  });

  it("does not create a shared bucket when IP headers are missing or loopback/unknown", async () => {
    const req1 = resolveClientIp(new Headers());
    const req2 = resolveClientIp(new Headers());
    const reqLoopback = resolveClientIp(new Headers({ "x-forwarded-for": "127.0.0.1" }));
    const reqUnknown = resolveClientIp(new Headers({ "x-real-ip": "unknown" }));

    expect(req1.isFallback).toBe(true);
    expect(req2.isFallback).toBe(true);
    expect(reqLoopback.isFallback).toBe(true);
    expect(reqUnknown.isFallback).toBe(true);

    // Each missing/shared-fallback request gets its own unique subject
    const subjects = new Set([
      req1.rateLimitSubject,
      req2.rateLimitSubject,
      reqLoopback.rateLimitSubject,
      reqUnknown.rateLimitSubject,
    ]);
    expect(subjects.size).toBe(4);

    // Exhausting req1's bucket does not affect req2
    const k1 = `test:fallback:${req1.rateLimitSubject}`;
    const k2 = `test:fallback:${req2.rateLimitSubject}`;
    expect((await rateLimitSliding(k1, 1, 600)).allowed).toBe(true);
    expect((await rateLimitSliding(k1, 1, 600)).allowed).toBe(false);
    expect((await rateLimitSliding(k2, 1, 600)).allowed).toBe(true);
  });

  it("uses tuned defaults (20/10m per IP, 10/10m per IP+tree) and formats wait times in minutes", () => {
    expect(getGiftInitIpLimit()).toBe(20);
    expect(getGiftInitIpTreeLimit()).toBe(10);
    expect(getGiftInitWindowSec()).toBe(600);

    expect(formatRetryAfterMinutes(45)).toBe("1 minute");
    expect(formatRetryAfterMinutes(1921)).toBe("33 minutes");
  });
});
