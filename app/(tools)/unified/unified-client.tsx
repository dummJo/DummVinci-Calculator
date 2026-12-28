"use client";
import { useState, useMemo, useCallback } from "react";


import CalcShell from "@/components/calc/CalcShell";
import FieldNumber from "@/components/calc/FieldNumber";
import FieldSelect from "@/components/calc/FieldSelect";
import FieldToggle from "@/components/calc/FieldToggle";
import ResultCard from "@/components/calc/ResultCard";
import RecentDropdown from "@/components/calc/RecentDropdown";
import ShareButton from "@/components/share/ShareButton";
import StandardsRef from "@/components/calc/StandardsRef";
import AuditFooter from "@/components/calc/AuditFooter";
import GuardPrompt from "@/components/calc/GuardPrompt";
import {
  errorsForFields, fieldErrorText, parseNumeric, validateUnifiedInputs,
  unifiedInputFrom, UNIFIED_STEP1_FIELDS, UNIFIED_STEP2_FIELDS,
} from "@/lib/calc/input-guard";
import type { UnifiedField } from "@/lib/calc/input-guard";
import { useLang } from "@/lib/i18n";
import Footer from "@/components/nav/Footer";
import { sizeMotorStarter, UnifiedResult, estimateAmps } from "@/lib/calc/unified";
import type { Voltage, DriveApp, IpRating } from "@/lib/calc/vsd";
import type { Insulation, Install } from "@/lib/calc/cable";
import { Download, CheckCircle, Info } from "lucide-react";
import RichText from "@/components/calc/RichText";
import { useToolHistory } from "@/lib/use-tool-history";

function SummaryStrip({ result, t }: { result: UnifiedResult, t: ReturnType<typeof useLang>["t"] }) {
  const specs = [
    { label: t.support.colCode + "*", value: result.vsd.partCode },
    { label: t.support.colKw, value: result.vsd.ratedKw },
    { label: t.support.colFuse, value: result.vsd.fuseA || "—" },
    { label: t.support.colBreaker + "*", value: result.breaker.partCode.split(" ")[0] },
    { label: t.support.colCable + "*", value: `${result.cable.phaseSize} mm²` },
    { label: t.support.colAir, value: result.vsd.panelAirflowRequired },
    { label: t.vsd.resIp, value: result.vsd.ip },
    { label: t.support.colFrame, value: result.vsd.frame },
    { label: t.support.colDim, value: `${result.vsd.h}×${result.vsd.w}×${result.vsd.d}` },
  ];

  return (
    <div className="apple-glass-card result-card-enter">
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 24,
      }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="iec-badge">
            <CheckCircle size={12} /> IEC 61439 & ABB COMPLIANT
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ 
              fontFamily: "var(--font-display)", 
              fontSize: 20, 
              color: "var(--fg)", 
              fontWeight: 400, 
              letterSpacing: "-0.02em",
              lineHeight: 1
            }}>
              <span style={{ fontWeight: 300, fontStyle: "italic", opacity: 0.6 }}>{t.unified.summaryUnified}</span>
              {" "}
              <span style={{ fontWeight: 800 }}>{t.unified.summaryEngineering}</span>
            </span>
          </div>
        </div>
        <button className="btn-icon" style={{ padding: "8px 12px", height: "auto", background: "rgba(255,255,255,0.08)", borderRadius: 16 }}>
          <Download size={16} style={{ color: "var(--fg)" }} />
        </button>
      </div>

      <div className="summary-specs-grid">
        {specs.map((s, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--muted-soft)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
              {s.label}
            </span>
            <span style={{ 
              fontFamily: "var(--font-mono)", 
              fontSize: 13, 
              fontWeight: 700, 
              color: "var(--accent)",
              wordBreak: "break-all",
              lineHeight: 1.2
            }}>
              {s.value}
            </span>
          </div>
        ))}
      </div>

      {/* PUNCH NOTE LEGEND (Data Origins) */}
      <div style={{ 
        marginTop: 32, paddingTop: 16, borderTop: "1px dashed rgba(255,255,255,0.08)", 
        display: "flex", flexWrap: "wrap", gap: "10px 24px", opacity: 0.7 
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--fg)" }}>
          <span style={{ color: "var(--accent)" }}>[*] Drive & Airflow (m³/h):</span> ABB Hardware Catalog (ACQ580/ACS880)
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--fg)" }}>
          <span style={{ color: "var(--accent)" }}>[*] Cable & V-Drop:</span> IEC 60364-5-52 (Conductor Derating)
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--fg)" }}>
          <span style={{ color: "var(--accent)" }}>[*] Breaker Sizing:</span> IEC 60947-2 (≥ 1.25× In + Motor Inrush Profile)
        </div>
      </div>
    </div>
  );
}

/** Initial field values and guard state. Used by the component tests; the route passes nothing. */
export interface UnifiedInitial {
  inputs?: Partial<Record<"motorKw" | "motorAmps" | "cableLen" | "ambient" | "fault", string>>;
  step?: 1 | 2;
  submitted?: boolean;
}

export default function UnifiedPage({ initial }: { initial?: UnifiedInitial } = {}) {
  const { t } = useLang();
  const tu = t.unified;

  // State
  const [motorKw, setMotorKw] = useState(initial?.inputs?.motorKw ?? "7.5");
  const [motorAmps, setMotorAmps] = useState(initial?.inputs?.motorAmps ?? "");
  const [voltage, setVoltage] = useState<Voltage>(400);
  const [app, setApp] = useState<DriveApp>("pump");
  const [heavy, setHeavy] = useState(false);
  const [cableLen, setCableLen] = useState(initial?.inputs?.cableLen ?? "30");
  const [insulation, setInsulation] = useState<Insulation>("PVC");
  const [install, setInstall] = useState<Install>("tray");
  const [ambient, setAmbient] = useState(initial?.inputs?.ambient ?? "35");
  const [fault, setFault] = useState(initial?.inputs?.fault ?? "10");
  const [variant, setVariant] = useState<"01" | "02" | "04" | "07" | "31" | "34" | "37" | "040C" | "040S">("01");
  const [ipPref, setIpPref] = useState<IpRating>("IP21");
  const [result, setResult] = useState<UnifiedResult | null>(null);
  const [step, setStep] = useState<number>(initial?.step ?? 1);
  // True after Next / Generate was pressed with invalid input. Messages then
  // follow the fields live until they are fixed.
  const [submitted, setSubmitted] = useState(initial?.submitted ?? false);

  // The FLA hint is shown only for a valid kW (finite, > 0). Otherwise it used to
  // print "-1.9 A" or "0.0 A", a number the calculation must not use.
  const estimatedFla = useMemo(() => {
    const kw = parseNumeric(motorKw);
    return kw.state === "ok" && kw.n > 0 ? estimateAmps(kw.n, voltage) : null;
  }, [motorKw, voltage]);

  const formInputs = useMemo(() => ({
    motorKw, motorAmps, voltage, app, heavy, cableLen, insulation, install,
    ambient, fault, variant, ipPref,
  }), [motorKw, motorAmps, voltage, app, heavy, cableLen, insulation, install,
       ambient, fault, variant, ipPref]);

  const applyInputs = useCallback((i: Record<string, unknown>) => {
    if (typeof i.motorKw    === "string")  setMotorKw(i.motorKw);
    if (typeof i.motorAmps  === "string")  setMotorAmps(i.motorAmps);
    if (typeof i.voltage    === "number")  setVoltage(i.voltage as Voltage);
    if (typeof i.app        === "string")  setApp(i.app as DriveApp);
    if (typeof i.heavy      === "boolean") setHeavy(i.heavy);
    if (typeof i.cableLen   === "string")  setCableLen(i.cableLen);
    if (i.insulation === "PVC" || i.insulation === "XLPE") setInsulation(i.insulation);
    if (["air","tray","conduit","buried"].includes(i.install as string)) setInstall(i.install as Install);
    if (typeof i.ambient    === "string")  setAmbient(i.ambient);
    if (typeof i.fault      === "string")  setFault(i.fault);
    if (typeof i.variant    === "string")  setVariant(i.variant as typeof variant);
    if (typeof i.ipPref     === "string")  setIpPref(i.ipPref as IpRating);
  }, []);

  const { saveSnapshot, restoreSnapshot } = useToolHistory("unified", formInputs, applyInputs);

  const guard = useMemo(
    () => validateUnifiedInputs({
      motorKw, motorAmps, voltage, app, variant, ipPref, cableLen, insulation, install, ambient, fault,
    }),
    [motorKw, motorAmps, voltage, app, variant, ipPref, cableLen, insulation, install, ambient, fault],
  );
  const stepErrors = errorsForFields(
    guard.errors,
    step === 1 ? UNIFIED_STEP1_FIELDS : step === 2 ? UNIFIED_STEP2_FIELDS : [],
  );
  const showErrors = submitted && Object.keys(stepErrors).length > 0;
  const fieldError = (f: UnifiedField, unit = ""): string | null => {
    const e = showErrors ? stepErrors[f] : undefined;
    return e ? fieldErrorText(e, tu, unit) : null;
  };

  // Step 1 -> 2: only the step 1 fields have to be valid.
  const goNext = () => {
    if (Object.keys(errorsForFields(guard.errors, UNIFIED_STEP1_FIELDS)).length > 0) {
      setSubmitted(true);
      setResult(null);
      return;
    }
    setSubmitted(false);
    setStep(2);
  };

  const calculate = () => {
    if (!guard.ok) {
      // Invalid input: no result, no history entry, never step 3. If a step 1
      // field is the problem (restored or shared state), go back to it.
      setSubmitted(true);
      setResult(null);
      if (Object.keys(errorsForFields(guard.errors, UNIFIED_STEP1_FIELDS)).length > 0) setStep(1);
      return;
    }
    setSubmitted(false);
    const res = sizeMotorStarter(unifiedInputFrom(guard.values, heavy));
    setResult(res);
    saveSnapshot(`${motorKw}kW ${app} → ${res.vsd.partCode} + ${res.cable.phaseSize}mm²`);
    setStep(3);
  };

  return (
    <CalcShell 
      label={tu.label} 
      title={tu.title} 
      subtitle={tu.subtitle}
      concept={tu.concept}
    >
      <style>{`
        .apple-glass-card {
          background: rgba(255, 255, 255, 0.03);
          backdrop-filter: blur(48px) saturate(200%);
          -webkit-backdrop-filter: blur(48px) saturate(200%);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 32px;
          padding: 28px;
          margin-bottom: 24px;
          box-shadow: 
            inset 0 1px 1px rgba(255, 255, 255, 0.15),
            0 12px 48px rgba(0, 0, 0, 0.3);
          position: relative;
          overflow: hidden;
        }
        .apple-glass-card::before {
          content: "";
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 100%;
          background: linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 100%);
          pointer-events: none;
        }
        .iec-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          background: rgba(var(--accent-rgb),0.15);
          color: var(--accent);
          border-radius: 20px;
          font-family: var(--font-mono);
          font-size: 9px;
          letter-spacing: 0.1em;
          font-weight: 700;
          border: 1px solid rgba(var(--accent-rgb),0.3);
        }
        .apple-inner-wrapper > div.apple-glass-card {
          margin-bottom: 24px;
          backdrop-filter: none !important;
          background: rgba(0, 0, 0, 0.2) !important;
          border-radius: 20px !important;
          border: 1px solid rgba(255,255,255,0.05) !important;
          box-shadow: none !important;
        }
        .summary-specs-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 20px 32px;
          align-items: start;
        }
        .result-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 20px;
        }
        .result-cards-grid > div {
          margin-top: 0 !important;
          height: 100%;
        }
        @media (max-width: 1024px) {
          .summary-specs-grid { grid-template-columns: repeat(4, 1fr); row-gap: 20px; }
        }
        @media (max-width: 600px) {
          .summary-specs-grid { 
            grid-template-columns: repeat(2, 1fr); 
            gap: 16px 12px;
          }
        }
        
        /* Wizard Animations */
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .wizard-pane {
          animation: slideInRight 0.4s cubic-bezier(0.1, 0.7, 0.1, 1);
        }
        .wizard-stepper {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 32px;
          padding: 0 16px;
        }
        .wizard-step {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          position: relative;
          z-index: 2;
          flex: 1;
        }
        .step-circle {
          width: 32px; height: 32px;
          border-radius: 16px;
          display: flex; align-items: center; justify-content: center;
          font-family: var(--font-mono); font-weight: 700; font-size: 14px;
          transition: all 0.3s ease;
        }
        .step-active {
          background: var(--accent); color: #000;
          box-shadow: 0 0 16px rgba(var(--accent-rgb),0.4);
        }
        .step-done {
          background: rgba(var(--accent-rgb),0.2); color: var(--accent);
          border: 1px solid var(--accent);
        }
        .step-pending {
          background: rgba(255,255,255,0.05); color: var(--muted);
          border: 1px solid rgba(255,255,255,0.1);
        }
        .wizard-connector {
          position: absolute; top: 16px; left: 50%; width: 100%;
          height: 2px; background: rgba(255,255,255,0.05); z-index: 1;
        }
        .wizard-connector-filled {
          height: 100%; background: var(--accent);
          transition: width 0.4s ease;
        }
        .wizard-nav-bar {
          display: flex; justify-content: space-between; gap: 16px; margin-top: 32px;
        }
      `}</style>

      {/* WIZARD STEPPER */}
      <div className="wizard-stepper">
        <div className="wizard-step">
          <div className={`step-circle ${step === 1 ? 'step-active' : 'step-done'}`}>1</div>
          <span style={{ fontSize: 10, color: step >= 1 ? 'var(--fg)' : 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{tu.stepMotorSpec}</span>
          <div className="wizard-connector">
            <div className="wizard-connector-filled" style={{ width: step > 1 ? '100%' : '0%' }} />
          </div>
        </div>
        <div className="wizard-step">
          <div className={`step-circle ${step === 2 ? 'step-active' : (step > 2 ? 'step-done' : 'step-pending')}`}>2</div>
          <span style={{ fontSize: 10, color: step >= 2 ? 'var(--fg)' : 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{tu.stepEnvRouting}</span>
          <div className="wizard-connector">
            <div className="wizard-connector-filled" style={{ width: step > 2 ? '100%' : '0%' }} />
          </div>
        </div>
        <div className="wizard-step">
          <div className={`step-circle ${step === 3 ? 'step-active' : 'step-pending'}`}>3</div>
          <span style={{ fontSize: 10, color: step >= 3 ? 'var(--fg)' : 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{tu.stepFinalBoq}</span>
        </div>
      </div>

      <div style={{ maxWidth: 800, margin: "0 auto" }}>

        {/* STEP 1 — MOTOR SPEC */}
        {step === 1 && (
          <div className="calc-col-input wizard-pane" style={{ width: "100%" }}>
            <div className="sec-label"><span>{tu.secMotor}</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginBottom: 24 }}>
              <FieldNumber
                label={tu.motorKw} value={motorKw} onChange={setMotorKw}
                hint={estimatedFla === null
                  ? t.vsd.motorPowerHint
                  : `${t.vsd.motorPowerHint} (FLA: ${estimatedFla.toFixed(1)} A)`}
                required
                error={fieldError("motorKw")}
              />
              <FieldSelect
                label={tu.voltage} value={voltage.toString()} onChange={v => setVoltage(parseInt(v) as Voltage)}
                error={fieldError("voltage")}
                options={[
                  { value: "380", label: "380 V (Standard)" },
                  { value: "400", label: "400 V (IEC standard)" },
                  { value: "415", label: "415 V (AU/NZ)" },
                  { value: "480", label: "480 V (NEMA)" },
                ]}
              />
              <FieldNumber
                label={tu.motorAmps} value={motorAmps} onChange={setMotorAmps}
                hint={tu.motorAmpsHint || "Optional if nameplate available"}
                error={fieldError("motorAmps")}
              />
            </div>

            <div style={{ height: 1, background: "var(--glass-border)", marginBottom: 24 }} />

            <div className="sec-label"><span>{tu.secAppDuty || "APPLICATION & DUTY"}</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginBottom: 24 }}>
              <FieldSelect
                label={tu.app} value={app} onChange={v => setApp(v as DriveApp)}
                error={fieldError("app")}
                options={[
                  { value: "pump",      label: t.vsd.appPump },
                  { value: "fan",       label: t.vsd.appFan },
                  { value: "crane",     label: t.vsd.appCrane },
                  { value: "conveyor",  label: t.vsd.appConveyor },
                ]}
              />
              <FieldToggle
                label={tu.heavy} checked={heavy} onChange={setHeavy}
                hint={t.vsd.heavyHint}
              />
            </div>

            <div style={{ height: 1, background: "var(--glass-border)", marginBottom: 24 }} />

            <div className="sec-label"><span>{tu.secDriveSpec || "DRIVE SPECIFICATION"}</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginBottom: 24 }}>
              <FieldSelect
                error={fieldError("variant")}
                label={tu.driveVariant} value={variant} onChange={v => setVariant(v as "01" | "02" | "04" | "07" | "31" | "34" | "37" | "040C" | "040S")}
                options={[
                  { value: "01", label: t.vsd.constWall },
                  { value: "02", label: t.vsd.constCompact },
                  { value: "04", label: t.vsd.constModule },
                  { value: "07", label: t.vsd.constCabinet },
                  { value: "31", label: t.vsd.constUlh },
                  { value: "34", label: t.vsd.constUlhModule },
                  { value: "37", label: t.vsd.constUlhCabinet },
                  { value: "040C", label: t.vsd.constAcs380C },
                  { value: "040S", label: t.vsd.constAcs380S },
                ]}
              />
              <FieldSelect
                label="Environmental Rating" value={ipPref} onChange={v => setIpPref(v as IpRating)}
                error={fieldError("ipPref")}
                options={[
                  { value: "IP21", label: "IP21 — Standard Wall/Indoor" },
                  { value: "IP55", label: "IP55 — Dust/Wet Protected" },
                  { value: "IP66", label: "IP66 — High Pressure Washdown" },
                ]}
              />
            </div>

            <div style={{ marginTop: 16, padding: 16, background: "rgba(var(--accent-rgb),0.08)", border: "1px solid rgba(var(--accent-rgb),0.2)", borderRadius: 16, display: "flex", gap: 12, marginBottom: 24 }}>
              <div style={{ color: "var(--accent)", marginTop: 2 }}><Info size={18} /></div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {(() => {
                  const appData = (() => {
                    if (app === "fan") return tu.appLegend.fan;
                    if (app === "crane") return tu.appLegend.crane;
                    if (app === "conveyor") return tu.appLegend.conveyor;
                    return tu.appLegend.pump;
                  })();
                  return (
                    <>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{tu.labelApplication || "APPLICATION"}: {appData.title}</span>
                      <span style={{ fontSize: 12, color: "var(--fg)", lineHeight: 1.5, opacity: 0.9 }}>
                        <RichText text={appData.desc} />
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="wizard-nav-bar" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <RecentDropdown tool="unified" onRestore={(snap) => { restoreSnapshot(snap); }} />
                <ShareButton tool="unified" inputs={formInputs} enabled={result !== null} />
              </div>
              <button className="btn-primary" style={{ padding: "14px 32px", minHeight: 44 }} onClick={goNext}>
                {tu.btnNextRouting || "Next: Routing & Environment →"}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 — ENV & ROUTING */}
        {step === 2 && (
          <div className="calc-col-input wizard-pane" style={{ width: "100%" }}>
            <div className="sec-label"><span>{t.cable.secInstall}</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, marginBottom: 24 }}>
              <FieldNumber label={tu.cableLen} value={cableLen} onChange={setCableLen} unit="m" error={fieldError("cableLen", "m")} />
              <FieldSelect
                label={t.cable.insulation} value={insulation} onChange={v => setInsulation(v as Insulation)}
                error={fieldError("insulation")}
                options={[
                  { value: "PVC",  label: t.cable.insulPvc },
                  { value: "XLPE", label: t.cable.insulXlpe },
                ]}
              />
              <FieldSelect
                label={t.cable.installMethod} value={install} onChange={v => setInstall(v as Install)}
                error={fieldError("install")}
                options={[
                  { value: "air",     label: t.cable.methodAir },
                  { value: "tray",    label: t.cable.methodTray },
                  { value: "conduit", label: t.cable.methodConduit },
                  { value: "buried",  label: t.cable.methodBuried },
                ]}
              />
              <FieldNumber label={tu.ambient} value={ambient} onChange={setAmbient} unit="°C" error={fieldError("ambient", "°C")} />
            </div>

            <div style={{ marginTop: 0, padding: 16, background: "rgba(var(--accent-rgb),0.08)", border: "1px solid rgba(var(--accent-rgb),0.2)", borderRadius: 16, display: "flex", gap: 12, marginBottom: 24 }}>
              <div style={{ color: "var(--accent)", marginTop: 2 }}><Info size={18} /></div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {(() => {
                  const installData = (() => {
                    if (install === "tray") return t.cable.methodLegend.tray;
                    if (install === "conduit") return t.cable.methodLegend.conduit;
                    if (install === "buried") return t.cable.methodLegend.buried;
                    return t.cable.methodLegend.air;
                  })();
                  return (
                    <>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{tu.labelMethod || "METHOD"}: {installData.title}</span>
                      <span style={{ fontSize: 12, color: "var(--fg)", lineHeight: 1.5, opacity: 0.9 }}>
                        <RichText text={installData.desc} />
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            <div style={{ height: 1, background: "var(--glass-border)", marginBottom: 24 }} />

            <div className="sec-label"><span>{t.breaker.secCircuit}</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, marginBottom: 24 }}>
              <FieldNumber label={tu.fault} value={fault} onChange={setFault} unit="kA" error={fieldError("fault", "kA")} />
            </div>

            <div className="wizard-nav-bar">
              <button className="btn-secondary" style={{ padding: "14px 32px", minHeight: 44, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "var(--r-md)", color: "white" }} onClick={() => setStep(1)}>
                ← Back
              </button>
              <button className="btn-primary" style={{ padding: "14px 48px", minHeight: 44 }} onClick={calculate}>
                {tu.btnGenBoq || "Generate System BOQ Draft"}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 — RESULTS */}
        {step === 3 && result && (
          <div className="calc-col-result wizard-pane">
            <div className="apple-inner-wrapper">
              <SummaryStrip result={result} t={t} />

              <div className="result-cards-grid">
                <ResultCard
                  title={tu.resTitle}
                  rows={[
                    { label: tu.resAmps, value: `${result.estimatedMotorAmps} A`, accent: true },
                  ]}
                />
                <ResultCard
                  title={tu.resVsd}
                  rows={[
                    { label: t.vsd.resPart,    value: result.vsd.partCode, accent: true },
                    { label: t.vsd.resFrame,   value: result.vsd.frame },
                    { label: t.vsd.resRatedKw, value: `${result.vsd.ratedKw} kW` },
                  ]}
                  warnings={result.vsd.warnings}
                />
                <ResultCard
                  title={tu.resCable}
                  rows={[
                    { label: t.cable.resSuggestion, value: result.cable.suggestion, accent: true },
                    { label: t.cable.resPhase,      value: `${result.cable.phaseSize} mm²` },
                    { label: t.cable.resGround,     value: `${result.cable.groundSize} mm²` },
                    { label: t.cable.resVdrop,      value: `${result.cable.vdropPct}%` },
                  ]}
                  warnings={result.cable.warnings}
                />
                <ResultCard
                  title={tu.resBreaker}
                  rows={[
                    { label: t.breaker.resPart,  value: result.breaker.partCode, accent: true },
                    { label: t.breaker.resNomA,  value: `${result.breaker.nominalA} A` },
                    { label: t.breaker.resIcu,   value: `${result.breaker.icuKa} kA` },
                  ]}
                  warnings={result.breaker.warnings}
                />
              </div>

              <div className="wizard-nav-bar" style={{ justifyContent: "center", marginTop: 40 }}>
                <button className="btn-secondary" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "var(--r-md)", padding: "12px 32px", color: "var(--fg)" }} onClick={() => { setStep(2); setResult(null); }}>
                  ← Modify Parameters
                </button>
                <button className="btn-primary" style={{ padding: "12px 32px" }} onClick={() => window.print()}>
                  {tu.btnExportPdf || "Export BOQ to PDF"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <GuardPrompt message={showErrors ? tu.promptFix : null} />

      {result && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
          <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
            Calculated per
          </span>
          <StandardsRef code="iec60364-cable-ampacity" />
          <StandardsRef code="iec60364-vdrop" />
          <StandardsRef code="iec60947-mccb" />
          <StandardsRef code="abb-vsd-derate" />
        </div>
      )}

      {result && (
        <AuditFooter inputs={formInputs} standards="IEC 60364 · IEC 60947-2 · ABB ACQ580/ACS880" />
      )}

      <Footer />
    </CalcShell>
  );
}
