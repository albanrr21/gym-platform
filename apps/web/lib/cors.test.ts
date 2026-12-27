import { afterEach, describe, expect, it, vi } from "vitest";
import { isAllowedOrigin } from "./cors";

describe("isAllowedOrigin", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("allows same-origin requests", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(
      isAllowedOrigin("https://my-app.vercel.app", "my-app.vercel.app"),
    ).toBe(true);
  });

  it("allows the root domain and gym subdomains over https", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    expect(isAllowedOrigin("https://example.com", "elite.example.com")).toBe(
      true,
    );
    expect(isAllowedOrigin("https://iron.example.com", "elite.example.com")).toBe(
      true,
    );
    expect(isAllowedOrigin("http://iron.example.com", "elite.example.com")).toBe(
      false,
    );
  });

  it("rejects foreign and look-alike origins in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ROOT_DOMAIN", "example.com");
    expect(isAllowedOrigin("https://evil.com", "example.com")).toBe(false);
    expect(isAllowedOrigin("https://evilexample.com", "example.com")).toBe(
      false,
    );
    expect(isAllowedOrigin("http://localhost:3000", "example.com")).toBe(false);
    expect(isAllowedOrigin("null", "example.com")).toBe(false);
  });

  it("allows localhost subdomains in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("ROOT_DOMAIN", "");
    expect(
      isAllowedOrigin("http://elite.localhost:3000", "localhost:3000"),
    ).toBe(true);
  });
});
