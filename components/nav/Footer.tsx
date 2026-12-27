"use client";
import { useEffect, useState } from "react";

import { useLang } from "@/lib/i18n";

export default function Footer() {
  const { t } = useLang();
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    // First visit per session = POST (increment). Later navs = GET (read-only),
    // so link-preview bots and prefetchers cannot inflate the count.
    const sessionKey = "dummvinci_session_seen";
    const hasSeen = sessionStorage.getItem(sessionKey);
    sessionStorage.setItem(sessionKey, "true");

    fetch("/api/views", { method: hasSeen ? "GET" : "POST", cache: "no-store" })
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.count === "number") setViews(data.count);
      })
      .catch(err => console.error("Failed to fetch views:", err));
  }, []);

  return (
    <footer style={{ marginBlockStart: 48, padding: "20px 16px 40px", textAlign: "center", borderBlockStart: "1px solid var(--border)" }}>
      <p style={{ margin: 0, color: "var(--fg)", fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 700 }}>
        {t.common.managedBy}
      </p>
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
      {views !== null && (
        <p style={{ margin: "12px 0 0", color: "var(--muted)", fontFamily: "var(--font-mono)", fontSize: 12 }}>
          {t.common.views}: {views}
        </p>
      )}
    </footer>
  );
}
