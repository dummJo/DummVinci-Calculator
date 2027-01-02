import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { isIP } from "node:net";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const COUNTRY_NAMES: Record<string, string> = {
  ID: "Indonesia", MY: "Malaysia", SG: "Singapore", PH: "Philippines",
  TH: "Thailand",  VN: "Vietnam",  US: "United States", JP: "Japan",
  CN: "China",     AU: "Australia", GB: "United Kingdom", DE: "Germany",
  IN: "India",     KR: "South Korea", TW: "Taiwan", HK: "Hong Kong",
  NL: "Netherlands", FR: "France", CA: "Canada", BR: "Brazil",
};

export async function GET() {
  try {
    const h = await headers();

    // Client IP from edge headers. Vercel appends the real client IP to x-forwarded-for.
    let ip = h.get("x-forwarded-for")?.split(",")[0]?.trim()
          || h.get("x-real-ip")?.trim()
          || "";
    if (ip.startsWith("::ffff:")) ip = ip.substring(7);          // IPv4-mapped IPv6
    if (!isIP(ip)) ip = "";                                  // reject garbage

    // Rate-limit per valid IP (or "anon" if not derivable).
    const rl = checkRateLimit(`ip:${ip || "anon"}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { ip: ip || "0.0.0.0", city: "Rate limited", country: "ID", country_name: "Indonesia", org: "Try again shortly" },
        { status: 429, headers: { ...rateLimitHeaders(rl), "Cache-Control": "no-store" } }
      );
    }

    // Vercel edge geo headers are authoritative when present — use them first.
    let city    = h.get("x-vercel-ip-city") || "";
    const cc    = (h.get("x-vercel-ip-country") || "").toUpperCase();
    try { city = city ? decodeURIComponent(city) : ""; } catch { /* keep raw */ }

    const country_name = cc ? (COUNTRY_NAMES[cc] || cc) : "";
    // No third-party IP enrichment: never send visitor IPs over cleartext HTTP.
    // The edge geo headers are sufficient for the supported display fields.

    return NextResponse.json({
      ip:           ip || "0.0.0.0",
      city:         city || "Unknown",
      country:      cc || "ID",
      country_name: country_name || "Indonesia",
      org:          "",
    }, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma":        "no-cache",
        "Expires":       "0",
      },
    });
  } catch (error) {
    console.error("IP route handler error:", error);
    return NextResponse.json({
      ip: "0.0.0.0",
      city: "Offline",
      country: "ID",
      country_name: "Indonesia",
      org: "Fallback Connection",
    }, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma":        "no-cache",
        "Expires":       "0",
      },
    });
  }
}
