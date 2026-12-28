"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

import { getRandomQuote, type Quote } from "@/lib/quotes";
import { useLang } from "@/lib/i18n";
import { readSession, writeSession } from "@/lib/safe-storage";

interface IpApiData {
  ip: string;
  city?: string;
  country: string;
  country_name: string;
  org?: string;
  error?: boolean;
}

// Hydration contract: everything that differs between server and client (the
// clock, the visitor IP and the random quote) starts as a fixed placeholder, so
// the server HTML and the first client render are identical, and is filled in
// from an effect after mount. suppressHydrationWarning is deliberately not used.
const CLOCK_PLACEHOLDER = "--:--:--";

const formatTime = () =>
  new Date().toLocaleTimeString("en-US", { hour12: true, hour: "2-digit", minute: "2-digit", second: "2-digit" });

function TerminalWidget() {
  const { t } = useLang();
  const [data, setData] = useState<IpApiData | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Clock: skip ticks while the tab is hidden (a backgrounded PWA/kiosk tab
    // would otherwise re-render this widget 86 400x/day for nobody) and resync
    // once when the tab becomes visible again.
    const tick = () => {
      if (!document.hidden) setTime(formatTime());
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);

    // Same-origin geolocated IP fetch (bypasses adblockers).
    fetch("/api/ip", { cache: "no-store" })
      .then(res => res.json())
      .then(d => {
        setData(d);
        setLoading(false);
      })
      .catch(e => {
        console.error("IP geolocator error:", e);
        setLoading(false);
      });

    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const clock = (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontVariantNumeric: "tabular-nums" }}>
      <Clock size={12} aria-hidden="true" /> {time ?? CLOCK_PLACEHOLDER}
    </span>
  );
  const rowStyle = { display: "flex", justifyContent: "center", alignItems: "center", flexWrap: "wrap", gap: "4px 10px", overflowWrap: "anywhere" } as const;
  const labelStyle = { textTransform: "uppercase", letterSpacing: "0.08em" } as const;

  return (
    <div
      style={{
        marginBlockStart: 24,
        fontFamily: "var(--font-mono), monospace",
        fontSize: 12,
        color: "var(--muted)",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        minBlockSize: 44,
      }}
    >
      {data ? (
        <>
          <div style={rowStyle}>
            <span style={labelStyle}>{t.common.yourIp}</span>
            <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 15, letterSpacing: "0.05em" }}>{data.ip}</span>
            <span style={{ fontWeight: 700, color: "var(--fg-soft)" }}>{data.country}</span>
          </div>
          <div style={{ ...rowStyle, gap: "4px 6px", letterSpacing: "0.02em" }}>
            <span>{data.city ? `${data.city}, ${data.country_name}` : data.country_name}</span>
            <span aria-hidden="true">·</span>
            {data.org && (
              <>
                <span>{data.org}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            {clock}
          </div>
        </>
      ) : (
        <div style={rowStyle}>
          <span style={labelStyle}>{t.common.yourIp}</span>
          <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 13, letterSpacing: "0.05em" }}>
            {loading ? "LOAD..." : "OFFLINE / BLOCKED"}
          </span>
          <span aria-hidden="true">·</span>
          {clock}
        </div>
      )}
    </div>
  );
}

export default function Footer() {
  const { t } = useLang();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    // Random quote: picked after mount only. Math.random() during render would
    // give the server and the client different text.
    const q = getRandomQuote();
    const quoteTimer = setTimeout(() => setQuote(q), 0);

    // First visit per session = POST (increment). Later navs = GET (read-only),
    // so link-preview bots and prefetchers cannot inflate the count.
    const sessionKey = "dummvinci_session_seen";
    // Blocked storage only means every load counts as a new visit.
    const hasSeen = readSession(sessionKey);
    writeSession(sessionKey, "true");

    fetch("/api/views", { method: hasSeen ? "GET" : "POST", cache: "no-store" })
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.count === "number") setViews(data.count);
      })
      .catch(err => console.error("Failed to fetch views:", err));

    return () => clearTimeout(quoteTimer);
  }, []);

  return (
    <footer style={{ marginBlockStart: 48, padding: "20px 16px 40px", textAlign: "center", borderBlockStart: "1px solid var(--border)" }}>
      <p style={{ margin: 0, color: "var(--fg)", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700 }}>
        {t.common.managedBy}
      </p>

      {/* Reserved height keeps the footer from jumping when the quote arrives.
          Hidden (and out of the accessibility tree) until a quote is chosen. */}
      <figure
        className="praxis-footer-quote"
        aria-hidden={quote ? undefined : true}
        style={{
          maxInlineSize: 420,
          minBlockSize: "5.5rem",
          margin: "12px auto 0",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 2,
          opacity: quote ? 1 : 0,
        }}
      >
        <blockquote style={{ margin: 0, fontFamily: "var(--font-body)", fontSize: 12, fontStyle: "italic", color: "var(--fg-soft)", lineHeight: 1.5 }}>
          &ldquo;{quote?.text}&rdquo;
        </blockquote>
        <figcaption style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
          {quote?.author}
        </figcaption>
      </figure>

      <p style={{ display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8, margin: "12px 0 0", color: "var(--fg-soft)", fontSize: 12 }}>
        <span style={{ display: "inline-grid", placeItems: "center", inlineSize: 28, blockSize: 28, borderRadius: "50%", overflow: "hidden", background: "#fff" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://www.ptts.co.id/uploads/1/3/3/7/133745061/logo-web_orig.png"
            alt="PTTS"
            width={25}
            height={25}
            style={{ objectFit: "contain" }}
          />
        </span>
        <span>{t.common.supportedBy}</span>
      </p>

      <TerminalWidget />

      {views !== null && (
        <p style={{ margin: "12px 0 0", color: "var(--muted)", fontFamily: "var(--font-mono)", fontSize: 12 }}>
          {t.common.views}: {views}
        </p>
      )}
    </footer>
  );
}
