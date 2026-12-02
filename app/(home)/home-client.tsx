"use client";
// app/page.tsx — PTTS Praxis Landing Page (by DummVinci)
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import Footer from "@/components/nav/Footer";
import { getRandomQuote, type Quote } from "@/lib/quotes";
import PraxisModal from "@/components/PraxisModal";
import { useState, useEffect, useRef, useSyncExternalStore } from "react";

function subscribeReducedMotion(onChange: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}
function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function getReducedMotionServerSnapshot() {
  return false;
}

// ── Philosophical rotating taglines ──────────────────────────────────────────
const HERO_LINES: Record<"en" | "id", string[]> = {
  en: [
    "Where engineering knowledge becomes specification",
    "Precision is not a feature — it is the standard",
    "From first principles to final installation",
    "Every watt accounted. Every ampere justified.",
    "A language of precision for those who build",
    "IEC-grounded. Field-tested. Consultant-grade.",
    "The instrument between insight and installation",
    "Knowledge without form is merely possibility",
  ],
  id: [
    "Di mana pengetahuan rekayasa menjadi spesifikasi",
    "Presisi bukan fitur — ini adalah standar",
    "Dari prinsip dasar hingga instalasi akhir",
    "Setiap watt diperhitungkan. Setiap ampere dijustifikasi.",
    "Bahasa presisi untuk mereka yang membangun",
    "Berbasis IEC. Teruji di lapangan. Setara konsultan.",
    "Jembatan antara wawasan dan instalasi",
    "Ilmu tanpa wujud hanyalah kemungkinan",
  ],
};


import {
  LayoutGrid, ChevronRight,
  ShieldPlus, Repeat, MonitorPlay, LineChart, Activity,
  Bolt, Box, GitFork, Cpu, ClipboardList
} from "lucide-react";

const SPEC_STRIP = [
  "IEC 60364-5-52", "IEC 60947-2", "IEC 61439-1", "IEC 60890", "IEC 60898",
  "DIN 43671", "SNI 0225:2011 (PUIL)", "ABB ACS880", "ABB ACQ580", 
  "STAHL CraneSystems", "Siemens SIRIUS", "Rittal TS 8", "NEMA ICS 2",
  "N2XSY / NYFGbY", "XLTC Standard"
];

// ── Inline SVG icons — no external dependency ────────────────────────────────
function IconCable() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h16" /><path d="M4 8h4v8H4z" /><path d="M16 8h4v8h-4z" />
      <path d="M8 12h8" />
    </svg>
  );
}
function IconVSD() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" />
      <path d="M12 4v2M12 18v2M4 12H2M22 12h-2" />
    </svg>
  );
}
function IconBreaker() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <path d="M12 7v5l3 3" /><circle cx="12" cy="17" r="1" />
    </svg>
  );
}
function IconBusbar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="10" width="20" height="4" rx="1" />
      <path d="M6 6v4M10 6v4M14 6v4M18 6v4M6 14v4M10 14v4M14 14v4M18 14v4" />
    </svg>
  );
}
function IconBrake() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 18L18 6" /><path d="M6 6h12v12" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}
function IconPanel() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="18" rx="2" />
      <path d="M8 3v18M2 9h6M2 15h6" />
      <circle cx="15" cy="11" r="3" />
      <path d="M15 8v1M15 14v1M12 11h1M18 11h1" />
    </svg>
  );
}
function IconUnified() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
function IconPLC() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 8v8M10 8v8" />
      <rect x="13" y="8" width="6" height="8" rx="1" />
      <circle cx="6" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IconStarter() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9h2l1 3 2-6 1 3h2" />
      <path d="M12 17v1" strokeWidth="2.4" />
    </svg>
  );
}
function IconDocument() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );
}

// ── Category config ────────────────────────────────────────────────────────
const CATEGORY_ORDER = ["Main", "Starter", "Power", "Panel", "Control", "Doc", "Learn", "Info"] as const;
function getCategoryLabel(cat: string, lang: string) {
  switch (cat) {
    case "Main": return lang === "id" ? "Mulai Cepat" : "Quick Start";
    case "Starter": return "Motor & Drive";
    case "Power": return lang === "id" ? "Distribusi Daya" : "Power Distribution";
    case "Panel": return "Panel & Enclosure";
    case "Control": return lang === "id" ? "Kontrol & Tuning" : "Control & Tuning";
    case "Doc": return lang === "id" ? "Generator Dokumen" : "Document Generator";
    case "Learn": return lang === "id" ? "Belajar & Referensi" : "Learn & Reference";
    case "Info": return lang === "id" ? "Referensi & Alat" : "Reference & Tools";
    default: return "";
  }
}

interface HomeLocale {
  calcs: Record<string, { title: string; desc: string } | undefined>;
}

function getCalcMeta(key: string, localeHome: HomeLocale) {
  switch (key) {
    case "unified": return localeHome.calcs.unified;
    case "vsd": return localeHome.calcs.vsd;
    case "cable": return localeHome.calcs.cable;
    case "breaker": return localeHome.calcs.breaker;
    case "busbar": return localeHome.calcs.busbar;
    case "starter": return localeHome.calcs.starter;
    case "plc": return localeHome.calcs.plc;
    case "support": return localeHome.calcs.support;
    case "layout": return localeHome.calcs.layout;
    case "brake": return localeHome.calcs.brake;
    case "panel": return localeHome.calcs.panel;
    case "pid": return localeHome.calcs.pid;
    case "convert": return localeHome.calcs.convert;
    case "tutorials": return localeHome.calcs.tutorials;
    case "skfMicrolog": return localeHome.calcs.skfMicrolog;
    case "icc": return localeHome.calcs.icc;
    case "transformer": return localeHome.calcs.transformer;
    case "selectivity": return localeHome.calcs.selectivity;
    case "abbDriveCare": return localeHome.calcs.abbDriveCare;
    case "capacitorKvar": return localeHome.calcs.capacitorKvar;
    case "workOrder": return localeHome.calcs.workOrder;
    default: return undefined;
  }
}

export default function HomePage() {
  const { t, lang } = useLang();
  const th = t.home;
  const [heroQuote, setHeroQuote] = useState<Quote | null>(null);

  // Rotating philosophical subtitle
  const lines = HERO_LINES[lang as "en" | "id"] ?? HERO_LINES.en;
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
  const [lineIdx, setLineIdx]     = useState(0);
  const [lineFade, setLineFade]   = useState(false);
  const lineTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reset to index 0 on language change without fade flicker.
  // Derived-state-during-render (per React docs) — one pass, no extra
  // post-commit render, and no set-state-in-effect lint violation.
  const [prevLang, setPrevLang] = useState(lang);
  if (prevLang !== lang) {
    setPrevLang(lang);
    setLineIdx(0);
    setLineFade(false);
  }

  useEffect(() => {
    if (prefersReducedMotion) return;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    lineTimer.current = setInterval(() => {
      setLineFade(true);
      fadeTimer = setTimeout(() => {
        setLineIdx((i: number) => (i + 1) % lines.length);
        setLineFade(false);
      }, 520);
    }, 6500);
    return () => {
      if (lineTimer.current) clearInterval(lineTimer.current);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [lines.length, prefersReducedMotion]);

  useEffect(() => {
    const tid = setTimeout(() => setHeroQuote(getRandomQuote()), 0);
    return () => clearTimeout(tid);
  }, []);

  const CALCS = [
    { href: "/unified",     key: "unified", tag: "Fastsizing", cat: "Main",     Icon: IconUnified, accent: true },
    { href: "/vsd",         key: "vsd",     tag: "VSD & BTU",   cat: "Starter",  Icon: IconVSD },
    { href: "/cable",       key: "cable",   tag: "Current",     cat: "Power",    Icon: IconCable },
    { href: "/breaker",     key: "breaker", tag: "Protection",  cat: "Power",    Icon: IconBreaker },
    { href: "/busbar",      key: "busbar",  tag: "Capacity",    cat: "Power",    Icon: IconBusbar },
    { href: "/starter",     key: "starter", tag: "Motor Sizing",cat: "Starter",  Icon: IconStarter },
    { href: "/plc",         key: "plc",     tag: "I/O Config",  cat: "Control",  Icon: IconPLC },
    { href: "/abb-support", key: "support", tag: "Reference",   cat: "Info",     Icon: ShieldPlus },
    { href: "/panel-layout",key: "layout",  tag: "Layout",      cat: "Panel",    Icon: LayoutGrid },
    { href: "/braking-resistor", key: "brake",   tag: "Regeneration",cat: "Starter",  Icon: IconBrake },
    { href: "/panel",       key: "panel",   tag: "Enclosure",   cat: "Panel",    Icon: IconPanel },
    { href: "/pid",         key: "pid",     tag: "Tuning",      cat: "Control",  Icon: LineChart },
    { href: "/convert",     key: "convert", tag: "Utility",     cat: "Info",     Icon: Repeat },
    { href: "/tutorials",   key: "tutorials", tag: "Guide",     cat: "Info",     Icon: MonitorPlay },
    { href: "/skf-microlog", key: "skfMicrolog", tag: "Vibration", cat: "Learn",   Icon: Activity },
    { href: "/abb-drivecare", key: "abbDriveCare", tag: "PDF Gen", cat: "Doc",   Icon: IconDocument },
    { href: "/work-order",    key: "workOrder",    tag: "Doc Gen", cat: "Doc",   Icon: ClipboardList },
    { href: "/icc",           key: "icc",          tag: "Fault",       cat: "Power",    Icon: Bolt },
    { href: "/transformer",   key: "transformer",  tag: "kVA Sizing",  cat: "Power",    Icon: Box },
    { href: "/selectivity",   key: "selectivity",  tag: "Discrim",     cat: "Power",    Icon: GitFork },
    { href: "/capacitor-kvar",key: "capacitorKvar",tag: "kVAR / PF",   cat: "Power",    Icon: Cpu },
  ];

  // Group calcs by category in defined order
  const grouped = CATEGORY_ORDER.map(cat => ({
    cat,
    label: getCategoryLabel(cat, lang),
    items: CALCS.filter(c => c.cat === cat),
  })).filter(g => g.items.length > 0);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "56px 20px 24px",
          width: "100%",
        }}
      >
        {/* Brand row + quote strip */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 20 }}>
          {/* ◈ mark */}
          <div
            style={{
              width: 32,
              height: 32,
              border: "1px solid var(--accent)",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "var(--font-mono)",
              fontSize: 15,
              color: "var(--accent)",
              flexShrink: 0,
              background: "rgba(var(--accent-rgb), 0.06)",
              marginTop: 2,
            }}
          >
            ◈
          </div>

          {/* Quote block */}
          <div
            style={{
              opacity: heroQuote ? 1 : 0,
              transition: "opacity 0.8s ease",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            {/* Quote text */}
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(11px, 1.3vw, 13px)",
                fontStyle: "italic",
                fontWeight: 300,
                color: "var(--fg-soft)",
                lineHeight: 1.45,
                letterSpacing: "0.005em",
              }}
            >
              &ldquo;{heroQuote?.text}&rdquo;
            </span>
            {/* Author */}
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                color: "var(--accent)",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                opacity: 0.75,
              }}
            >
              — {heroQuote?.author}
            </span>
          </div>
        </div>


        {/* Title — editorial typographic contrast */}
        <div style={{ marginBottom: 16 }}>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 400,
              color: "var(--fg)",
              letterSpacing: "-0.03em",
              lineHeight: 1,
              margin: "0 0 16px",
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            {/* "PTTS" — thin italic eyebrow, muted */}
            <span
              style={{
                fontWeight: 300,
                fontStyle: "italic",
                fontSize: "clamp(28px, 5vw, 48px)",
                opacity: 0.55,
                letterSpacing: "0.04em",
              }}
            >
              {t.nav.brandDumm}
            </span>
            {/* "Praxis" — extrabold, accent, dominant */}
            <span
              style={{
                fontWeight: 800,
                fontStyle: "normal",
                fontSize: "clamp(52px, 10vw, 92px)",
                color: "var(--accent)",
                letterSpacing: "-0.05em",
                lineHeight: 0.9,
              }}
            >
              {t.nav.brandVinci}
            </span>
          </h1>

          {/* "Calculator" as a compact mono eyebrow label */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                width: 24,
                height: 1,
                background: "var(--accent)",
                opacity: 0.5,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fontWeight: 600,
                color: "var(--accent)",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
              }}
            >
              {t.nav.brandCalculator}
            </span>
          </div>
        </div>


        {/* Animated philosophical subtitle */}
        <div style={{ margin: "0 0 16px", display: "flex", flexDirection: "column", gap: 4 }}>
          <style>{`
            @keyframes tagline-in {
              from { opacity: 0; transform: translateY(4px); }
              to   { opacity: 1; transform: translateY(0); }
            }
            @media (prefers-reduced-motion: reduce) {
              .hero-tagline {
                animation: none !important;
                transition: none !important;
              }
            }
          `}</style>

          {/* Rotating phrase */}
          <p
            key={lineIdx}
            className="hero-tagline"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "clamp(11px, 1.4vw, 13px)",
              color: "var(--muted)",
              letterSpacing: "0.06em",
              margin: 0,
              lineHeight: 1.45,
              opacity: prefersReducedMotion ? 1 : lineFade ? 0 : 1,
              transform: prefersReducedMotion ? "none" : lineFade ? "translateY(-3px)" : "translateY(0)",
              transition: prefersReducedMotion ? "none" : "opacity 0.52s ease, transform 0.52s ease",
              animation: !prefersReducedMotion && !lineFade ? "tagline-in 0.6s ease both" : "none",
            }}
          >
            {lines[lineIdx]}
          </p>

          {/* Persistent "by DummVinci" anchor */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{
              width: 18,
              height: 1,
              background: "var(--accent)",
              opacity: 0.45,
              flexShrink: 0,
            }} />
            <span style={{
              fontFamily: "var(--font-mono)",
              fontSize: "clamp(9px, 1.1vw, 11px)",
              fontWeight: 600,
              color: "var(--accent)",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              opacity: 0.8,
            }}>
              by DummVinci
            </span>
            {!prefersReducedMotion && (
              <>
                {/* Dot separator */}
                <span style={{ color: "var(--accent)", opacity: 0.3, fontSize: 10 }}>·</span>
                {/* Progress dots */}
                <div style={{ display: "flex", gap: 3, alignItems: "center" }}>
                  {lines.map((_, i) => (
                    <div
                      key={i}
                      style={{
                        width: i === lineIdx ? 12 : 4,
                        height: 3,
                        borderRadius: 2,
                        background: i === lineIdx ? "var(--accent)" : "var(--muted)",
                        opacity: i === lineIdx ? 0.8 : 0.25,
                        transition: "width 0.55s ease, opacity 0.55s ease",
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <style>{`
          .hero-pills {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: center;
            justify-content: center;
            margin: 14px 0 16px;
          }
          @media (min-width: 768px) {
            .hero-pills { justify-content: flex-end; }
          }
        `}</style>
        <div className="hero-pills">
          <PraxisModal />
          <a
            href="https://www.ptts.co.id"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 12px",
              background: "rgba(29, 78, 216, 0.1)",
              border: "1px solid rgba(29, 78, 216, 0.3)",
              borderRadius: "var(--r-pill)",
              color: "var(--fg)",
              textDecoration: "none",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              transition: "all 0.2s ease",
            }}
          >
            Supported by PT Prima Tekindo Tirta Sejahtera
          </a>
        </div>


        {/* Spec strip (Auto-sliding Marquee) */}
        <div
          style={{
            paddingTop: 16,
            borderTop: "1px solid var(--hairline-soft)",
            overflow: "hidden",
            width: "100%",
            position: "relative",
          }}
        >
          {/* Gradient fade masks for smooth edges */}
          <div style={{ position: "absolute", top: 16, bottom: 0, left: 0, width: 40, background: "linear-gradient(to right, var(--bg) 0%, transparent 100%)", zIndex: 2, pointerEvents: "none" }} />
          <div style={{ position: "absolute", top: 16, bottom: 0, right: 0, width: 40, background: "linear-gradient(to left, var(--bg) 0%, transparent 100%)", zIndex: 2, pointerEvents: "none" }} />
          
          <div className="spec-marquee" style={{ gap: 16 }}>
            {[...SPEC_STRIP, ...SPEC_STRIP].map((s, i) => (
              <span key={`${s}-${i}`} className="tag" style={{ letterSpacing: "0.08em", fontSize: 10, padding: "3px 10px", whiteSpace: "nowrap" }}>
                {s}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* ─── Section label ─────────────────────────────────────────────── */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 20px 10px", width: "100%" }}>
        <div className="sec-label">
          <span>{th.secCalculators}</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--muted)", marginLeft: 2 }}>
            {CALCS.length} tools
          </span>
        </div>
      </div>

      {/* ─── Card Grid by Category ─────────────────────────────────────── */}
      <main
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "0 12px 0",
          width: "100%",
          flex: 1,
        }}
      >
        {grouped.map((group, gi) => (
          <div key={group.cat} style={{ marginBottom: gi === grouped.length - 1 ? 0 : 24 }}>
            {/* Category header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 8px",
                marginBottom: 10,
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 600,
                  color: "var(--accent)",
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  opacity: 1,
                }}
              >
                {group.label}
              </span>
              <div
                style={{
                  flex: 1,
                  height: 1,
                  background: "var(--hairline-soft)",
                  opacity: 0.7,
                }}
              />
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 9,
                  color: "var(--muted-soft)",
                  letterSpacing: "0.06em",
                }}
              >
                {group.items.length}
              </span>
            </div>

            {/* Cards grid */}
            <div className="home-card-grid">
              {group.items.map((calc) => {
                const meta = getCalcMeta(calc.key, th);
                // Trim description to ~60 chars for card brevity
                const shortDesc = meta?.desc
                  ? meta.desc.length > 80
                    ? meta.desc.slice(0, 77) + "…"
                    : meta.desc
                  : "";

                return (
                  <Link
                    key={calc.key}
                    href={calc.href}
                    id={`calc-card-${calc.key}`}
                    className="home-card cursor-card"
                    style={{ textDecoration: "none" }}
                  >
                    {/* Top row: Icon + Tag */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
                      <div
                        className="card-icon"
                        style={{
                          width: 38,
                          height: 38,
                          border: "1px solid var(--glass-border)",
                          borderRadius: "var(--r-md)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: calc.accent ? "var(--accent)" : "var(--muted)",
                          background: calc.accent ? "rgba(var(--accent-rgb), 0.08)" : "rgba(255,255,255,0.03)",
                          flexShrink: 0,
                        }}
                      >
                        <calc.Icon />
                      </div>
                      <span
                        className="tag"
                        style={{
                          letterSpacing: "0.06em",
                          fontSize: 8,
                          padding: "1px 6px",
                          textTransform: "uppercase",
                          opacity: 0.8,
                          ...(calc.accent ? { color: "var(--accent)", borderColor: "rgba(var(--accent-rgb), 0.5)", background: "rgba(var(--accent-rgb), 0.1)" } : {}),
                        }}
                      >
                        {calc.tag}
                      </span>
                    </div>

                    {/* Title */}
                    <h2
                      style={{
                        fontFamily: "var(--font-display)",
                        fontSize: "14px",
                        fontWeight: 600,
                        color: "var(--fg)",
                        letterSpacing: "-0.01em",
                        margin: "0 0 5px",
                        lineHeight: 1.2,
                      }}
                    >
                      {meta?.title || "Untitled"}
                    </h2>

                    {/* Description */}
                    <p
                      style={{
                        fontFamily: "var(--font-body)",
                        fontSize: "11px",
                        color: "var(--fg-soft)",
                        lineHeight: 1.4,
                        margin: 0,
                        opacity: 0.85,
                        fontWeight: 400,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {shortDesc}
                    </p>

                    {/* Bottom arrow hint */}
                    <div
                      className="home-card-arrow"
                      style={{
                        position: "absolute",
                        bottom: 10,
                        right: 10,
                        opacity: 0,
                        color: "var(--accent)",
                        transition: "opacity 0.2s ease, transform 0.2s ease",
                        transform: "translateX(-4px)",
                      }}
                    >
                      <ChevronRight size={14} strokeWidth={2} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </main>

      <Footer />
    </div>
  );
}
