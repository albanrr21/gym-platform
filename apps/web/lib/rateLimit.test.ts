import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, getClientIp, getRetryAfterSeconds } from "./rateLimit";

describe("checkRateLimit", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("allows requests up to the limit, then blocks", () => {
    const key = "test:limit";
    expect(checkRateLimit(key, 2, 1000)).toBe(true);
    expect(checkRateLimit(key, 2, 1000)).toBe(true);
    expect(checkRateLimit(key, 2, 1000)).toBe(false);
  });

  it("allows requests again once the window has passed", () => {
    const key = "test:window";
    expect(checkRateLimit(key, 1, 1000)).toBe(true);
    expect(checkRateLimit(key, 1, 1000)).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(checkRateLimit(key, 1, 1000)).toBe(true);
  });

  it("reports seconds until the oldest hit expires", () => {
    const key = "test:retry";
    expect(getRetryAfterSeconds(key)).toBe(0);
    checkRateLimit(key, 1, 60_000);
    vi.advanceTimersByTime(20_000);
    expect(getRetryAfterSeconds(key)).toBe(40);
  });

  it("tracks keys independently", () => {
    expect(checkRateLimit("test:a", 1, 1000)).toBe(true);
    expect(checkRateLimit("test:b", 1, 1000)).toBe(true);
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for address", () => {
    const headers = new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" });
    expect(getClientIp(headers)).toBe("1.2.3.4");
  });

  it("trims whitespace around the forwarded address", () => {
    const headers = new Headers({ "x-forwarded-for": "  9.9.9.9 , 10.0.0.1" });
    expect(getClientIp(headers)).toBe("9.9.9.9");
  });

  it("falls back to x-real-ip, then 'unknown'", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});
