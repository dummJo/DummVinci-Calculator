import { afterEach, describe, expect, it, vi } from "vitest";
const { requestHeaders } = vi.hoisted(() => ({ requestHeaders: vi.fn() }));
vi.mock("next/headers", () => ({ headers: requestHeaders }));
import { GET } from "./route";

describe("IP route privacy", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses edge location without transmitting visitor IP to an external service", async () => {
    requestHeaders.mockResolvedValue(new Headers({
      "x-forwarded-for": "203.0.113.33",
      "x-vercel-ip-country": "ID",
      "x-vercel-ip-city": "Jakarta",
    }));
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ip: "203.0.113.33", city: "Jakarta", country_name: "Indonesia", org: "" });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects malformed IPv6 rather than echoing it", async () => {
    requestHeaders.mockResolvedValue(new Headers({ "x-forwarded-for": "::::" }));
    const response = await GET();
    expect(await response.json()).toMatchObject({ ip: "0.0.0.0" });
  });
});
