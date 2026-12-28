import { describe, it, expect } from "vitest";
import {
  parseNumeric,
  validateVsdInputs,
  validateUnifiedInputs,
  vsdInputFrom,
  unifiedInputFrom,
  fieldErrorText,
  errorsForFields,
  UNIFIED_STEP1_FIELDS,
  UNIFIED_STEP2_FIELDS,
  type VsdRaw,
  type UnifiedRaw,
} from "./input-guard";
import { sizeVsd, type Voltage } from "./vsd";
import { sizeMotorStarter, estimateAmps } from "./unified";
import { T } from "@/lib/i18n";

// Synthetic inputs only. Defaults mirror the initial field values of the pages.
const vsdDefaults: VsdRaw = {
  motorKw: "22", voltage: "400", app: "pump", ambient: "40", altitude: "0",
  deltaT: "12", variant: "01", ipPref: "IP21",
};
const uniDefaults: UnifiedRaw = {
  motorKw: "7.5", motorAmps: "", voltage: 400, app: "pump", variant: "01", ipPref: "IP21",
  cableLen: "30", insulation: "PVC", install: "tray", ambient: "35", fault: "10",
};
const vsd = (o: Partial<VsdRaw> = {}) => validateVsdInputs({ ...vsdDefaults, ...o });
const uni = (o: Partial<UnifiedRaw> = {}) => validateUnifiedInputs({ ...uniDefaults, ...o });

// The mapping the pages used before the guard (a48cb7f). Valid input must reach
// the calculation unchanged, so the new mapping is compared against this.
function legacyVsd(r: VsdRaw, heavy = false) {
  return {
    motorKw: parseFloat(r.motorKw as string) || 0,
    voltage: (parseInt(r.voltage as string) || 400) as Voltage,
    app: r.app as never,
    dutyHeavy: heavy,
    panelDeltaT: parseFloat(r.deltaT as string) || 12,
    ambientC: parseFloat(r.ambient as string) || 40,
    altitudeM: parseFloat(r.altitude as string) || 0,
    variant: r.variant as never,
    ipPreference: r.ipPref as never,
  };
}
function legacyUnified(r: UnifiedRaw, heavy = false) {
  return {
    motorKw: parseFloat(r.motorKw as string) || 0,
    motorAmps: r.motorAmps ? parseFloat(r.motorAmps as string) : undefined,
    voltage: r.voltage as Voltage,
    app: r.app as never,
    dutyHeavy: heavy,
    cableLengthM: parseFloat(r.cableLen as string) || 0,
    cableInsulation: r.insulation as never,
    cableInstall: r.install as never,
    ambientC: parseFloat(r.ambient as string) || 0,
    faultCurrentKa: parseFloat(r.fault as string) || 0,
    panelDeltaT: 10,
    driveVariant: r.variant as never,
    ipPreference: r.ipPref as never,
  };
}

describe("parseNumeric", () => {
  it("separates empty, not-a-number and numbers", () => {
    expect(parseNumeric("")).toEqual({ state: "empty" });
    expect(parseNumeric("   ")).toEqual({ state: "empty" });
    expect(parseNumeric("abc")).toEqual({ state: "nan" });
    expect(parseNumeric("NaN")).toEqual({ state: "nan" });
    expect(parseNumeric("1e309")).toEqual({ state: "nan" }); // Infinity
    expect(parseNumeric("Infinity")).toEqual({ state: "nan" });
    expect(parseNumeric(undefined)).toEqual({ state: "nan" });
    expect(parseNumeric(" 22 ")).toEqual({ state: "ok", n: 22 });
    expect(parseNumeric("-0.01")).toEqual({ state: "ok", n: -0.01 });
  });
});

describe("/vsd guard", () => {
  // V1 V2 V3 V5: valid input
  it.each(["22", "0.75", "7.5", "55", "0.5", "22.00"])("accepts kW %s", (kw) => {
    const r = vsd({ motorKw: kw });
    expect(r.ok).toBe(true);
    expect(r.values?.motorKw).toBe(parseFloat(kw));
  });

  it("V1: 22 kW sizes ACQ580-01-062A-4 as before the guard", () => {
    const r = vsd({ motorKw: "22" });
    if (!r.ok) throw new Error("expected valid");
    const res = sizeVsd(vsdInputFrom(r.values, false));
    expect(res.partCode).toBe("ACQ580-01-062A-4");
    expect(res.ratedKw).toBe(30);
  });

  it("V3: 0.5 kW is valid and still picks the smallest frame", () => {
    const r = vsd({ motorKw: "0.5" });
    if (!r.ok) throw new Error("expected valid");
    expect(sizeVsd(vsdInputFrom(r.values, false)).partCode).toBe("ACQ580-01-02A7-4");
  });

  // V4 H1: huge but finite goes to the existing no-match path
  it.each(["250", "1000", "99999", "1e308"])("V4/H1: huge kW %s is valid and reaches the no-match path", (kw) => {
    const r = vsd({ motorKw: kw });
    if (!r.ok) throw new Error("expected valid");
    const res = sizeVsd(vsdInputFrom(r.values, false));
    expect(res.partCode).toBe("—");
    expect(res.ratedKw).toBe(0);
  });

  it("V5: altitude 1050 and ambient 22.5 are valid (no step check)", () => {
    expect(vsd({ altitude: "1050", ambient: "22.5" }).ok).toBe(true);
  });

  // E1 Z1 N1 X1
  it.each([
    ["E1 empty", ""],
    ["Z1 zero", "0"],
    ["Z1 zero 2dp", "0.00"],
    ["Z1 0.004 after the field rounds it", (0.004).toFixed(2)],
    ["N1 negative", "-1"],
    ["N1 small negative", "-0.01"],
    ["X1 text", "abc"],
    ["X1 NaN", "NaN"],
    ["X1 overflow", "1e309"],
  ])("%s kW is blocked with the kW message", (_n, kw) => {
    const r = vsd({ motorKw: kw });
    expect(r.ok).toBe(false);
    expect(r.errors.motorKw).toEqual({ code: "kw" });
    expect(r.values).toBeNull();
  });

  // R1 R2
  it.each([
    ["9", false], ["56", false], ["", false], ["abc", false],
    ["10", true], ["55", true], ["40", true],
  ])("R1/R2: ambient %s -> valid=%s", (v, ok) => {
    const r = vsd({ ambient: v });
    expect(r.ok).toBe(ok);
    if (!ok) expect(r.errors.ambient).toEqual({ code: "range", min: 10, max: 55 });
  });

  // R3
  it.each([
    ["-1", false], ["5001", false], ["", false], ["0", true], ["5000", true], ["1050", true],
  ])("R3: altitude %s -> valid=%s", (v, ok) => {
    const r = vsd({ altitude: v });
    expect(r.ok).toBe(ok);
    if (!ok) expect(r.errors.altitude).toEqual({ code: "range", min: 0, max: 5000 });
  });

  // R4
  it.each([
    ["4", false], ["26", false], ["0", false], ["", false], ["5", true], ["25", true], ["12", true],
  ])("R4: panel dT %s -> valid=%s", (v, ok) => {
    const r = vsd({ deltaT: v });
    expect(r.ok).toBe(ok);
    if (!ok) expect(r.errors.deltaT).toEqual({ code: "range", min: 5, max: 25 });
  });

  it("blocks option values that are not in the page lists (restore / share link only)", () => {
    expect(vsd({ voltage: "230" }).errors.voltage).toEqual({ code: "option" });
    expect(vsd({ app: "xyz" }).errors.app).toEqual({ code: "option" });
    expect(vsd({ variant: "99" }).errors.variant).toEqual({ code: "option" });
    expect(vsd({ ipPref: "IP99" }).errors.ipPref).toEqual({ code: "option" });
  });

  // U1 U2: A mode. The page state is the derived kW string (FieldKwAmp onChange).
  it("U1: A mode 40 A @ 400 V is valid and equals the kW mode result for the derived kW", () => {
    const kw = ((40 * 1.7320508 * 400 * 0.85) / 1000).toFixed(2); // FieldKwAmp ampsToKw, pf 0.85
    const viaAmps = vsd({ motorKw: kw });
    if (!viaAmps.ok) throw new Error("expected valid");
    expect(kw).toBe("23.56");
    expect(sizeVsd(vsdInputFrom(viaAmps.values, false))).toEqual(
      sizeVsd(legacyVsd({ ...vsdDefaults, motorKw: kw })),
    );
  });

  it.each([
    ["-1.9 A", (((-1.9) * 1.7320508 * 400 * 0.85) / 1000).toFixed(2)],
    ["0 A", "0.00"],
    ["empty", "0.00"],
  ])("U2: A mode %s is blocked and shows the amps message", (_n, derivedKw) => {
    const r = vsd({ motorKw: derivedKw });
    expect(r.ok).toBe(false);
    const e = r.errors.motorKw!;
    expect(fieldErrorText(e, T.en.vsd, "", { ampsMode: true })).toBe("Enter a motor current greater than 0 A.");
    expect(fieldErrorText(e, T.id.vsd, "", { ampsMode: true })).toBe("Masukkan arus motor lebih dari 0 A.");
  });

  // U3 U4: unit switch. Switching the pill does not call onChange, so the page
  // state is untouched; the message wording follows the mode.
  it("U3/U4: the unit switch changes only the wording, never the validity", () => {
    const e = vsd({ motorKw: "0.00" }).errors.motorKw!;
    expect(fieldErrorText(e, T.en.vsd, "")).toBe("Enter a motor power greater than 0 kW.");
    expect(fieldErrorText(e, T.en.vsd, "", { ampsMode: true })).toBe("Enter a motor current greater than 0 A.");
    expect(vsd({ motorKw: "22.00" }).ok).toBe(true);
  });

  // U5: voltage change re-derives kW; 690 V is a valid option (no-match result in the catalog)
  it("U5: 690 V is valid input", () => {
    expect(vsd({ voltage: "690" }).ok).toBe(true);
  });

  it("range messages carry the bounds and the unit in both languages", () => {
    const e = vsd({ ambient: "9" }).errors.ambient!;
    expect(fieldErrorText(e, T.en.vsd, "°C")).toBe("Enter a value from 10 to 55 °C.");
    expect(fieldErrorText(e, T.id.vsd, "°C")).toBe("Masukkan nilai 10–55 °C.");
  });
});

describe("/unified guard", () => {
  // V6 V7 V8
  it("V6: 22 kW gives ACQ580-01-062A-4, 41.5 A, 10 mm2 as before the guard", () => {
    const r = uni({ motorKw: "22" });
    if (!r.ok) throw new Error("expected valid");
    const res = sizeMotorStarter(unifiedInputFrom(r.values, false));
    expect(res.vsd.partCode).toBe("ACQ580-01-062A-4");
    expect(res.estimatedMotorAmps).toBeCloseTo(41.5, 1);
    expect(res.cable.phaseSize).toBe(10);
  });

  it("V7: 7.5 kW with empty FLA uses the estimate (14.2 A)", () => {
    const r = uni({ motorKw: "7.5", motorAmps: "" });
    if (!r.ok) throw new Error("expected valid");
    expect(r.values.motorAmps).toBeUndefined();
    expect(sizeMotorStarter(unifiedInputFrom(r.values, false)).estimatedMotorAmps).toBeCloseTo(14.2, 1);
    expect(estimateAmps(7.5, 400)).toBeCloseTo(14.2, 1);
  });

  it("V8: 22 kW with FLA 50 uses the manual FLA", () => {
    const r = uni({ motorKw: "22", motorAmps: "50" });
    if (!r.ok) throw new Error("expected valid");
    expect(sizeMotorStarter(unifiedInputFrom(r.values, false)).estimatedMotorAmps).toBe(50);
  });

  it("V9: 1000 kW is valid and reaches the existing no-match outputs", () => {
    const r = uni({ motorKw: "1000" });
    if (!r.ok) throw new Error("expected valid");
    const res = sizeMotorStarter(unifiedInputFrom(r.values, false));
    expect(res.vsd.partCode).toBe("—");
  });

  // E2 Z2 N2 X2
  it.each(["", "0", "-1", "abc", "NaN", "1e309"])("E2/Z2/N2/X2: kW %j is blocked on step 1", (kw) => {
    const r = uni({ motorKw: kw });
    expect(r.ok).toBe(false);
    expect(r.errors.motorKw).toEqual({ code: "kw" });
    const step1 = errorsForFields(r.errors, UNIFIED_STEP1_FIELDS);
    expect(Object.keys(step1)).toEqual(["motorKw"]);
  });

  // F1 F2
  it.each(["-1.9", "-5", "0", "abc"])("F1: FLA %j is blocked and never falls back to the estimate", (fla) => {
    const r = uni({ motorKw: "7.5", motorAmps: fla });
    expect(r.ok).toBe(false);
    expect(r.errors.motorAmps).toEqual({ code: "fla" });
  });

  it("F2: FLA 0.1 is valid; empty FLA is valid", () => {
    expect(uni({ motorAmps: "0.1" }).ok).toBe(true);
    expect(uni({ motorAmps: "" }).ok).toBe(true);
    expect(uni({ motorAmps: "  " }).ok).toBe(true);
  });

  // C1 C2 C3
  it.each(["0", "-10", "", "abc"])("C1: cable length %j is blocked on step 2", (v) => {
    const r = uni({ cableLen: v });
    expect(r.errors.cableLen).toEqual({ code: "positive" });
    expect(Object.keys(errorsForFields(r.errors, UNIFIED_STEP2_FIELDS))).toEqual(["cableLen"]);
    expect(Object.keys(errorsForFields(r.errors, UNIFIED_STEP1_FIELDS))).toEqual([]);
  });

  it.each(["0", "-1", "", "abc"])("C2: fault level %j is blocked", (v) => {
    expect(uni({ fault: v }).errors.fault).toEqual({ code: "positive" });
  });

  it("C3: fault 200 kA is valid and reaches the existing no-breaker path", () => {
    const r = uni({ fault: "200" });
    if (!r.ok) throw new Error("expected valid");
    const res = sizeMotorStarter(unifiedInputFrom(r.values, false));
    expect(res.breaker.warnings.join(" ")).toMatch(/No breaker found/i);
  });

  // A1 A2
  it.each(["", "abc", "NaN"])("A1: ambient %j needs a value", (v) => {
    expect(uni({ ambient: v }).errors.ambient).toEqual({ code: "required" });
  });

  it.each(["-5", "80", "0", "35.5"])("A2: ambient %s is valid (finite; range is an open engineering decision)", (v) => {
    expect(uni({ ambient: v }).ok).toBe(true);
  });

  it("blocks option values that are not in the page lists", () => {
    expect(uni({ voltage: 690 }).errors.voltage).toEqual({ code: "option" });
    expect(uni({ app: "compressor" }).errors.app).toEqual({ code: "option" });
    expect(uni({ insulation: "EPR" }).errors.insulation).toEqual({ code: "option" });
    expect(uni({ install: "wall" }).errors.install).toEqual({ code: "option" });
  });

  it("UV: changing the voltage does not make an invalid kW valid", () => {
    for (const v of [380, 400, 415, 480]) {
      expect(uni({ motorKw: "-1", voltage: v }).errors.motorKw).toEqual({ code: "kw" });
    }
  });

  it("messages exist in both languages", () => {
    const fla = uni({ motorAmps: "-5" }).errors.motorAmps!;
    expect(fieldErrorText(fla, T.en.unified)).toBe("Leave empty or enter a current greater than 0 A.");
    expect(fieldErrorText(fla, T.id.unified)).toBe("Kosongkan, atau isi arus lebih dari 0 A.");
    const pos = uni({ cableLen: "0" }).errors.cableLen!;
    expect(fieldErrorText(pos, T.en.unified, "m")).toBe("Enter a value greater than 0 m.");
    expect(fieldErrorText(pos, T.id.unified, "m")).toBe("Masukkan nilai lebih dari 0 m.");
    const req = uni({ ambient: "" }).errors.ambient!;
    expect(fieldErrorText(req, T.en.unified, "°C")).toBe("Enter the ambient temperature.");
    expect(fieldErrorText(req, T.id.unified, "°C")).toBe("Masukkan suhu sekitar.");
  });
});

describe("parity with a48cb7f for valid input", () => {
  const kws = ["0.5", "0.75", "7.5", "22", "55", "250", "1000", "99999"];
  const voltages = ["380", "400", "415", "480", "690"];
  const apps = ["pump", "fan", "crane", "conveyor", "compressor"];
  const variants = ["01", "02", "04", "07", "31", "34", "37", "040C", "040S"];
  const ips = ["IP21", "IP55", "IP66"];

  it("/vsd: the validated input equals the legacy mapping, and so does the sizing result", () => {
    let n = 0;
    for (const motorKw of kws)
      for (const voltage of voltages)
        for (const app of apps)
          for (const variant of variants)
            for (const ipPref of ips)
              for (const [ambient, altitude, deltaT] of [["40", "0", "12"], ["22.5", "1050", "10"], ["55", "3000", "25"], ["10", "5000", "5"]])
                for (const heavy of [false, true]) {
                  const raw: VsdRaw = { motorKw, voltage, app, ambient, altitude, deltaT, variant, ipPref };
                  const g = validateVsdInputs(raw);
                  if (!g.ok) throw new Error(`expected valid: ${JSON.stringify(raw)}`);
                  const input = vsdInputFrom(g.values, heavy);
                  expect(input).toEqual(legacyVsd(raw, heavy));
                  n++;
                }
    expect(n).toBe(8 * 5 * 5 * 9 * 3 * 4 * 2);
    // result-level check on a spread of rows
    for (const motorKw of kws) {
      const raw: VsdRaw = { ...vsdDefaults, motorKw };
      const g = validateVsdInputs(raw);
      if (!g.ok) throw new Error("expected valid");
      expect(sizeVsd(vsdInputFrom(g.values, false))).toEqual(sizeVsd(legacyVsd(raw)));
    }
  });

  it("/unified: the validated input equals the legacy mapping, and so does the result", () => {
    let n = 0;
    for (const motorKw of kws)
      for (const motorAmps of ["", "50", "0.1"])
        for (const voltage of [380, 400, 415, 480])
          for (const app of ["pump", "fan", "crane", "conveyor"])
            for (const variant of ["01", "02", "07", "040C"])
              for (const [cableLen, ambient, fault] of [["30", "35", "10"], ["150", "-5", "200"], ["0.5", "60", "0.5"]])
                for (const heavy of [false, true]) {
                  const raw: UnifiedRaw = { ...uniDefaults, motorKw, motorAmps, voltage, app, variant, cableLen, ambient, fault };
                  const g = validateUnifiedInputs(raw);
                  if (!g.ok) throw new Error(`expected valid: ${JSON.stringify(raw)}`);
                  const input = unifiedInputFrom(g.values, heavy);
                  expect(input).toEqual(legacyUnified(raw, heavy));
                  n++;
                }
    expect(n).toBe(8 * 3 * 4 * 4 * 4 * 3 * 2);
    for (const motorKw of kws) {
      const raw: UnifiedRaw = { ...uniDefaults, motorKw };
      const g = validateUnifiedInputs(raw);
      if (!g.ok) throw new Error("expected valid");
      expect(sizeMotorStarter(unifiedInputFrom(g.values, false))).toEqual(sizeMotorStarter(legacyUnified(raw)));
    }
  });

  it("the guard messages contain no product name", () => {
    const re = /ACQ580|ACS880|ACS580|ACH580|ACS380|5SY|5SL|3VA|3VJ|NYY/;
    const strings: string[] = [];
    for (const lang of [T.en, T.id]) {
      for (const d of [lang.vsd, lang.unified]) {
        const rec = d as unknown as Record<string, unknown>;
        for (const k of ["errKw", "errAmps", "errFla", "errRequired", "errOption", "promptFix"]) {
          if (typeof rec[k] === "string") strings.push(rec[k] as string);
        }
        if (typeof rec.errRange === "function") strings.push((rec.errRange as (a: number, b: number, c: string) => string)(10, 55, "°C"));
        if (typeof rec.errPositive === "function") strings.push((rec.errPositive as (u: string) => string)("m"));
      }
    }
    expect(strings.length).toBeGreaterThanOrEqual(16);
    for (const s of strings) expect(s).not.toMatch(re);
  });
});
