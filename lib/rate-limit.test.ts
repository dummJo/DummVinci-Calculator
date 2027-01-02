import { afterEach, describe, expect, it, vi } from "vitest";
const { requestHeaders } = vi.hoisted(() => ({ requestHeaders: vi.fn() }));
vi.mock("next/headers", () => ({ headers: requestHeaders }));

describe("bounded in-memory rate limits", () => {
  afterEach(() => vi.useRealTimers());

  it("caps new buckets, preserves existing limits, and releases stale state", async () => {
    vi.useFakeTimers();
    vi.resetModules();
    const { checkRateLimit } = await import("./rate-limit");
    for (let i = 0; i < 10_000; i++) {
      expect(checkRateLimit(`synthetic:${i}`, 2, 60_000).allowed).toBe(true);
    }
    expect(checkRateLimit("synthetic:overflow", 2, 60_000).allowed).toBe(false);
    expect(checkRateLimit("synthetic:0", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("synthetic:0", 2, 60_000).allowed).toBe(false);
    vi.advanceTimersByTime(120_001);
    expect(checkRateLimit("synthetic:overflow", 2, 60_000).allowed).toBe(true);
  });

  it("collapses malformed forwarded address strings to anon", async () => {
    requestHeaders.mockResolvedValue(new Headers({ "x-forwarded-for": "not-an-ip" }));
    const { clientIp } = await import("./rate-limit");
    expect(await clientIp()).toBe("anon");
    requestHeaders.mockResolvedValue(new Headers({ "x-forwarded-for": "::ffff:203.0.113.9" }));
    expect(await clientIp()).toBe("203.0.113.9");
  });
});
