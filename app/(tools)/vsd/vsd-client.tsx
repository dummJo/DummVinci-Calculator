// app/vsd/vsd-client.tsx — VSD + Airflow Sizing Calculator
"use client";

import { useState, useMemo, useCallback } from "react";
import CalcShell from "@/components/calc/CalcShell";
import FieldNumber from "@/components/calc/FieldNumber";
import FieldSelect from "@/components/calc/FieldSelect";
import FieldToggle from "@/components/calc/FieldToggle";
import FieldKwAmp from "@/components/calc/FieldKwAmp";
import ResultCard from "@/components/calc/ResultCard";
import RecentDropdown from "@/components/calc/RecentDropdown";
import ShareButton from "@/components/share/ShareButton";
import StandardsRef from "@/components/calc/StandardsRef";
import AuditFooter from "@/components/calc/AuditFooter";
import GuardPrompt from "@/components/calc/GuardPrompt";
import { sizeVsd, VsdResult, IpRating } from "@/lib/calc/vsd";
import type { DriveApp } from "@/lib/calc/vsd";
import { fieldErrorText, validateVsdInputs, vsdInputFrom, VSD_BOUNDS } from "@/lib/calc/input-guard";
import type { VsdField } from "@/lib/calc/input-guard";
import { useLang } from "@/lib/i18n";
import Footer from "@/components/nav/Footer";
import Footnote from "@/components/calc/Footnote";
import { useToolHistory } from "@/lib/use-tool-history";

/** Initial field values and guard state. Used by the component tests; the route passes nothing. */
export interface VsdInitial {
  inputs?: Partial<Record<"motorKw" | "voltage" | "deltaT" | "ambient" | "altitude", string>>;
  submitted?: boolean;
}

export default function VsdPage({ initial }: { initial?: VsdInitial } = {}) {
  const { t } = useLang();
  const tv = t.vsd;

  const [motorKw, setMotorKw] = useState(initial?.inputs?.motorKw ?? "22");
  const [voltage, setVoltage] = useState<string>(initial?.inputs?.voltage ?? "400");
  const [app,     setApp]     = useState<DriveApp>("pump");
  const [heavy,   setHeavy]   = useState(false);
  const [deltaT,   setDeltaT]   = useState(initial?.inputs?.deltaT ?? "12");
  const [ambient,  setAmbient]  = useState(initial?.inputs?.ambient ?? "40");
  const [altitude, setAltitude] = useState(initial?.inputs?.altitude ?? "0");
  const [variant, setVariant] = useState<"01" | "02" | "04" | "07" | "31" | "34" | "37" | "040C" | "040S">("01");
  const [ipPref,  setIpPref]  = useState<IpRating>("IP21");

  const [result, setResult] = useState<VsdResult | null>(null);
  // True after a calculation was attempted with invalid input. Messages then
  // follow the fields live until they are fixed.
  const [submitted, setSubmitted] = useState(initial?.submitted ?? false);
  // FieldKwAmp keeps its own display string; remount it when a restored or
  // shared snapshot sets the kW state so the field shows the value in use.
  const [kwFieldKey, setKwFieldKey] = useState(0);

  const voltageNum = useMemo(() => parseFloat(voltage) || 400, [voltage]);

  const formInputs = useMemo(() => ({
    motorKw, voltage, app, heavy, deltaT, ambient, altitude, variant, ipPref,
  }), [motorKw, voltage, app, heavy, deltaT, ambient, altitude, variant, ipPref]);

  const applyInputs = useCallback((i: Record<string, unknown>) => {
    if (typeof i.motorKw  === "string") { setMotorKw(i.motorKw); setKwFieldKey(k => k + 1); }
    if (typeof i.voltage  === "string") setVoltage(i.voltage);
    if (typeof i.app      === "string") setApp(i.app as DriveApp);
    if (typeof i.heavy    === "boolean") setHeavy(i.heavy);
    if (typeof i.deltaT   === "string") setDeltaT(i.deltaT);
    if (typeof i.ambient  === "string") setAmbient(i.ambient);
    if (typeof i.altitude === "string") setAltitude(i.altitude);
    if (typeof i.variant  === "string") setVariant(i.variant as typeof variant);
    if (typeof i.ipPref   === "string") setIpPref(i.ipPref as IpRating);
  }, []);

  const { saveSnapshot, restoreSnapshot } = useToolHistory("vsd", formInputs, applyInputs);

  const guard = useMemo(
    () => validateVsdInputs({ motorKw, voltage, app, ambient, altitude, deltaT, variant, ipPref }),
    [motorKw, voltage, app, ambient, altitude, deltaT, variant, ipPref],
  );
  const showErrors = submitted && !guard.ok;
  const fieldError = (f: VsdField, unit = ""): string | null => {
    const e = showErrors ? guard.errors[f] : undefined;
    return e ? fieldErrorText(e, tv, unit) : null;
  };

  function handleCalc() {
    if (!guard.ok) {
      // Invalid input: no recommendation, no stale result, no history entry.
      setSubmitted(true);
      setResult(null);
      return;
    }
    setSubmitted(false);
    const r = sizeVsd(vsdInputFrom(guard.values, heavy));
    setResult(r);
    saveSnapshot(
      r.ratedKw > 0
        ? `${motorKw}kW ${app} → ${r.family} ${r.frame}`
        : `${motorKw}kW ${app} — no match`,
    );
  }

  const isCrane = app === "crane" || heavy;

  return (
    <CalcShell 
      label={tv.label} 
      title={tv.title} 
      subtitle={tv.subtitle}
      concept={tv.concept}
    >
      <div className="vinci-card" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="sec-label"><span>MOTOR & POWER</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, marginBottom: 20 }}>
          <FieldKwAmp
            key={kwFieldKey}
            label={tv.motorPower}
            voltage={voltageNum}
            defaultMode="kw"
            defaultKw={parseFloat(motorKw)}
            onChange={(_, kw) => setMotorKw(kw.toFixed(2))}
            required
            hint={tv.motorPowerHint}
            error={fieldError("motorKw") ? { kw: tv.errKw, a: tv.errAmps } : null}
          />
          <FieldSelect
            label={tv.lineVoltage} value={voltage} onChange={setVoltage}
            error={fieldError("voltage")}
            options={[
              { value: "380", label: "380 V (Standard)" },
              { value: "400", label: "400 V (IEC standard)" },
              { value: "415", label: "415 V (AU/NZ)" },
              { value: "480", label: "480 V (NEMA)" },
              { value: "690", label: "690 V (HV mining)" },
            ]}
          />
        </div>

        <div style={{ height: 1, background: "var(--glass-border)", marginBottom: 20 }} />

        <div className="sec-label"><span>APPLICATION DYNAMICS</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, marginBottom: 20 }}>
          <FieldSelect
            label={tv.app} value={app} onChange={v => setApp(v as DriveApp)}
            error={fieldError("app")}
            options={[
              { value: "pump",       label: tv.appPump },
              { value: "fan",        label: tv.appFan },
              { value: "crane",      label: tv.appCrane },
              { value: "conveyor",   label: tv.appConveyor },
              { value: "compressor", label: tv.appCompressor },
            ]}
            hint={
              app === "crane" || heavy ? tv.appHintCrane : 
              app === "fan" ? tv.appHintAch : 
              app === "compressor" ? tv.appHintCompressor : 
              tv.appHintAcq
            }
          />
          <FieldToggle
            label={tv.heavy} checked={heavy} onChange={setHeavy} hint={tv.heavyHint}
          />
          <FieldNumber
            label={tv.ambient} unit="°C"
            value={ambient} onChange={setAmbient}
            min={10} max={55} step={1} hint={tv.ambientHint}
            error={fieldError("ambient", VSD_BOUNDS.ambient.unit)}
          />
          <FieldNumber
            label="Altitude" unit="m"
            value={altitude} onChange={setAltitude}
            min={0} max={5000} step={100}
            error={fieldError("altitude", VSD_BOUNDS.altitude.unit)}
            hint="ABB derate: 1%/100m above 1000m"
          />
        </div>

        <div style={{ height: 1, background: "var(--glass-border)", marginBottom: 20 }} />

        <div className="sec-label"><span>HARDWARE CONFIGURATION</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, marginBottom: 20 }}>
          <FieldSelect
            label="Environmental (IP)" value={ipPref} onChange={v => setIpPref(v as IpRating)}
            error={fieldError("ipPref")}
            options={[
              { value: "IP21", label: "IP21 (Wall / Inside Panel)" },
              { value: "IP55", label: "IP55 (Dust/Water Protected)" },
              { value: "IP66", label: "IP66 (Wash-down / Extreme)" },
            ]}
          />
          <FieldSelect
            error={fieldError("variant")}
            label={tv.construction} value={variant} onChange={v => setVariant(v as "01" | "02" | "04" | "07" | "31" | "34" | "37" | "040C" | "040S")}
            options={[
              { value: "01", label: tv.constWall },
              { value: "02", label: tv.constCompact },
              { value: "04", label: tv.constModule },
              { value: "07", label: tv.constCabinet },
              { value: "31", label: tv.constUlh },
              { value: "34", label: tv.constUlhModule },
              { value: "37", label: tv.constUlhCabinet },
              { value: "040C", label: tv.constAcs380C },
              { value: "040S", label: tv.constAcs380S },
            ]}
          />
          <FieldNumber
            label={tv.panelDt} unit="K"
            value={deltaT} onChange={setDeltaT}
            min={5} max={25} step={1} hint={tv.panelDtHint}
            error={fieldError("deltaT", VSD_BOUNDS.deltaT.unit)}
          />
        </div>

        {isCrane && (
          <div style={{
            padding: "10px 14px",
            background: "rgba(var(--accent-rgb), 0.07)",
            border: "1px solid var(--gold-deep)",
            borderRadius: "var(--r-md)",
            fontFamily: "var(--font-mono)",
            fontSize: "var(--fs-xs)",
            color: "var(--parchment-dim)",
            lineHeight: 1.65,
            letterSpacing: "0.02em",
          }}>
            {tv.craneNote}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
          <button className="btn-primary" onClick={handleCalc}
            style={{ flex: "1 1 200px", justifyContent: "center", minHeight: 44 }}>
            {tv.btnCalc}
          </button>
          <RecentDropdown tool="vsd" onRestore={restoreSnapshot} />
          <ShareButton tool="vsd" inputs={formInputs} enabled={result !== null} />
        </div>
      </div>

      <GuardPrompt message={showErrors ? tv.promptFix : null} />

      {result && (
        <ResultCard
          title={tv.resTitle}
          rows={[
            { label: tv.resFamily,       value: result.family, accent: true },
            { label: tv.resPart,         value: result.partCode, accent: true },
            { label: tv.resIp,           value: result.ip },
            { label: tv.resFrame,        value: result.frame },
            { label: tv.resNomA,         value: result.nominalA > 0 ? `${result.nominalA} A` : "—" },
            { label: tv.resRatedKw,      value: result.ratedKw > 0 ? `${result.ratedKw} kW` : "—" },
            { label: tv.resPloss,        value: result.plossW > 0 ? `${result.plossW} W` : "—" },
            { label: tv.resHsAirflow,    value: result.heatsinkAirflow > 0 ? `${result.heatsinkAirflow} m³/h` : "—" },
            { label: tv.resPanelAirflow, value: result.panelAirflowRequired > 0 ? `${result.panelAirflowRequired} m³/h` : "—", accent: result.panelAirflowRequired > 0 },
          ]}
          recommendation={result.recommendation}
          warnings={result.warnings}
          features={result.keyFeatures}
          featuresLabel={tv.resFeatures}
        />
      )}

      {result && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
          <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
            Calculated per
          </span>
          <StandardsRef code="abb-vsd-derate" />
        </div>
      )}

      {result && (
        <AuditFooter inputs={formInputs} standards="ABB ACQ580/ACS880 HW manual" />
      )}

      <Footnote />
      <Footer />
    </CalcShell>
  );
}
