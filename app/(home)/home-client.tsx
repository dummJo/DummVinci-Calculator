"use client";

import Link from "next/link";
import PraxisModal from "@/components/PraxisModal";
import Footer from "@/components/nav/Footer";
import { useLang } from "@/lib/i18n";
import styles from "./home.module.css";

const groups = [
  { en: "Motor & drive", id: "Motor & drive", tools: [["starter", "/starter"], ["brake", "/braking-resistor"]] },
  { en: "Power distribution", id: "Distribusi daya", tools: [["cable", "/cable"], ["breaker", "/breaker"], ["busbar", "/busbar"], ["icc", "/icc"], ["transformer", "/transformer"], ["selectivity", "/selectivity"], ["capacitorKvar", "/capacitor-kvar"]] },
  { en: "Panels & controls", id: "Panel & kontrol", tools: [["panel", "/panel"], ["layout", "/panel-layout"], ["plc", "/plc"], ["pid", "/pid"]] },
  { en: "Documents", id: "Dokumen", tools: [["abbDriveCare", "/abb-drivecare"], ["workOrder", "/work-order"]] },
  { en: "Support & reference", id: "Dukungan & referensi", tools: [["support", "/abb-support"], ["convert", "/convert"], ["tutorials", "/tutorials"], ["skfMicrolog", "/skf-microlog"]] },
] as const;

export default function HomeClient() {
  const { lang, t } = useLang();
  const id = lang === "id";

  return (
    <>
      <main className={styles.home}>
        <section className={styles.intro} aria-labelledby="praxis-title">
          <div>
            <h1 id="praxis-title"><i>{t.nav.brandDumm}</i> <strong>{t.nav.brandVinci}</strong> <sup>{t.nav.brandCalculator}</sup></h1>
            <p>{id ? "Kalkulator presales untuk sizing motor, drive, kabel, dan proteksi panel." : "Presales calculators for motors, drives, cables, and panel protection."}</p>
          </div>
          <div className={styles.actions}>
            <Link href="/unified" id="calc-card-unified" className={styles.primary}>
              <strong>Fast Sizing</strong>
              <span>{id ? "Pilih VSD, kabel, dan breaker untuk satu feeder motor." : "Size a drive, cable, and breaker for one motor feeder."}</span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </Link>
            <Link href="/vsd" id="calc-card-vsd" className={styles.secondary}>
              <strong>{id ? "Sizing VSD" : "VSD Sizing"}</strong>
              <span>{id ? "Pilih drive ABB dan hitung kebutuhan aliran udara panel." : "Select an ABB drive and estimate panel airflow."}</span>
              <span className={styles.arrow} aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        <section className={styles.catalog} aria-labelledby="praxis-catalog">
          <h2 id="praxis-catalog">{t.home.secCalculators}</h2>
          <div className={styles.groups}>
            {groups.map(group => (
              <div key={group.en}>
                <h3>{group[lang]}</h3>
                <ul>
                  {group.tools.map(([key, href]) => (
                    <li key={key}>
                      <Link href={href} id={`calc-card-${key}`} prefetch={false}>{t.home.calcs[key].title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <div className={styles.credits}>
          <PraxisModal />
          <a href="https://www.ptts.co.id" target="_blank" rel="noopener noreferrer">{t.common.supportedBy}</a>
        </div>
      </main>
      <Footer />
    </>
  );
}
