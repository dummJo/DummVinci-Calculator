"use client";
import ThemeToggle from "@/components/ThemeToggle";
import { useLang, type Lang } from "@/lib/i18n";

import Link from "next/link";

// ─── Lang pill toggle ─────────────────────────────────────────────────────────
function LangToggle() {
  const { lang, setLang } = useLang();

  return (
    <div
      role="group"
      aria-label="Language"
      style={{
        display: "flex",
        background: "var(--glass-bg)",
        border: "1px solid var(--glass-border)",
        borderRadius: "var(--r-pill)",
        padding: 2,
        gap: 2,
        flexShrink: 0,
      }}
    >
      {(["en", "id"] as Lang[]).map(l => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          style={{
            minWidth: 44,
            minHeight: 44,
            padding: "4px 10px",
            borderRadius: "var(--r-pill)",
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            border: "none",
            cursor: "pointer",
            background: lang === l ? "var(--accent)" : "transparent",
            color: lang === l ? "var(--bg-deep, #090807)" : "var(--muted)",
            fontWeight: lang === l ? 700 : 500,
            transition: "background 0.16s ease, color 0.16s ease",
            lineHeight: 1,
          }}
        >
          {l === "en" ? "EN" : "ID"}
        </button>
      ))}
    </div>
  );
}

export default function TopBar() {
  const { t } = useLang();

  return (
    <header
      aria-label="Site header"
      className="praxis-site-header"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 90,
        height: "var(--nav-height)",
        background: "var(--bg)",
        borderBottom: "1px solid var(--border)",

        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 clamp(10px, 3vw, 20px)",
        gap: 8,
      }}
    >
      {/* Logo */}
      {/* No aria-label: the accessible name comes from the visible wordmark
          (PTTS Praxis Suite) so it satisfies WCAG 2.5.3 Label in Name. */}
      <Link href="/" style={{ display: "flex", alignItems: "center", minHeight: 44, gap: 6, flexShrink: 0, textDecoration: "none" }}>
        <div style={{
          height: 32,
          width: 32,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 8,
          overflow: "hidden",
          border: "1.5px solid var(--border)",
          boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-dv-ptts.png" width={32} height={32} alt="" style={{ height: "100%", width: "100%", objectFit: "cover" }} />
        </div>
        <div style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--fs-md)",
          color: "var(--fg)",
          letterSpacing: "-0.02em",
          lineHeight: 1.1,
          whiteSpace: "nowrap",
          display: "flex",
          alignItems: "baseline",
          gap: "0.15em"
        }}>
          <span style={{ fontWeight: 300, fontStyle: "italic" }}>{t.nav.brandDumm}</span>
          <span style={{ fontWeight: 700, color: "var(--accent)" }}>{t.nav.brandVinci}</span>
          <span style={{ 
            fontFamily: "var(--font-mono)", 
            fontSize: 8, 
            fontWeight: 500, 
            letterSpacing: "0.15em", 
            textTransform: "uppercase",
            marginLeft: 4,
            color: "var(--accent)"
          }}>
            {t.nav.brandCalculator}
          </span>
        </div>
      </Link>

      {/* Controls */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <LangToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}
