// Invalid-input guard for /vsd and /unified.
//
// Pure validators: raw form strings in, per-field errors or parsed numbers out.
// The calculation modules (vsd.ts, unified.ts, cable.ts, breaker.ts) are not
// touched; the pages call them only when `ok` is true, with the numbers parsed
// here.
//
// Parsing rule (the only one used by every numeric field):
//   1. blank string          -> EMPTY
//   2. Number(trimmed) is not finite (NaN, "abc", "1e309") -> NOT A NUMBER
//   3. otherwise the per-field rule below applies.
// `parseFloat(s) || fallback` is deliberately not used: `||` turns a typed 0 and
// NaN into the fallback, which is how an empty kW field used to size the
// smallest drive. `input.checkValidity()` is not used either: stepMismatch
// would reject valid entries such as altitude 1050 (step 100).

import type { VsdInput, Voltage } from "./vsd";
import type { UnifiedInput } from "./unified";

export type NumParse =
  | { state: "empty" }
  | { state: "nan" }
  | { state: "ok"; n: number };

export function parseNumeric(raw: unknown): NumParse {
  if (typeof raw !== "string") return { state: "nan" };
  const s = raw.trim();
  if (s === "") return { state: "empty" };
  const n = Number(s);
  if (!Number.isFinite(n)) return { state: "nan" };
  return { state: "ok", n };
}

export type FieldError =
  | { code: "kw" }
  | { code: "fla" }
  | { code: "positive" }
  | { code: "required" }
  | { code: "option" }
  | { code: "range"; min: number; max: number };

/** Copy supplied by the i18n dictionaries (t.vsd / t.unified). */
export interface GuardCopy {
  errKw: string;
  errAmps?: string;
  errFla?: string;
  errRequired?: string;
  errOption: string;
  errRange?: (min: number, max: number, unit: string) => string;
  errPositive?: (unit: string) => string;
}

export function fieldErrorText(
  e: FieldError,
  copy: GuardCopy,
  unit = "",
  opts: { ampsMode?: boolean } = {},
): string {
  switch (e.code) {
    case "kw":
      return opts.ampsMode && copy.errAmps ? copy.errAmps : copy.errKw;
    case "fla":
      return copy.errFla ?? copy.errKw;
    case "positive":
      return copy.errPositive ? copy.errPositive(unit) : copy.errKw;
    case "required":
      return copy.errRequired ?? copy.errKw;
    case "range":
      return copy.errRange ? copy.errRange(e.min, e.max, unit) : copy.errKw;
    case "option":
      return copy.errOption;
  }
}

// ── shared rules ────────────────────────────────────────────────────────────

/** finite and > 0, no upper bound (larger values reach the existing no-match path) */
function positive(raw: unknown): { n: number } | { error: FieldError } {
  const p = parseNumeric(raw);
  if (p.state === "ok" && p.n > 0) return { n: p.n };
  return { error: { code: "positive" } };
}

function power(raw: unknown): { n: number } | { error: FieldError } {
  const p = parseNumeric(raw);
  if (p.state === "ok" && p.n > 0) return { n: p.n };
  return { error: { code: "kw" } };
}

function inRange(raw: unknown, min: number, max: number): { n: number } | { error: FieldError } {
  const p = parseNumeric(raw);
  if (p.state === "ok" && p.n >= min && p.n <= max) return { n: p.n };
  return { error: { code: "range", min, max } };
}

function oneOf<T extends string>(raw: unknown, allowed: readonly T[]): { v: T } | { error: FieldError } {
  const s = typeof raw === "string" ? raw : typeof raw === "number" ? String(raw) : "";
  return (allowed as readonly string[]).includes(s) ? { v: s as T } : { error: { code: "option" } };
}

// ── option lists (identical to the lists rendered by the pages) ─────────────

export const VSD_VOLTAGES = ["380", "400", "415", "480", "690"] as const;
export const UNIFIED_VOLTAGES = ["380", "400", "415", "480"] as const;
export const VSD_APPS = ["pump", "fan", "crane", "conveyor", "compressor"] as const;
export const UNIFIED_APPS = ["pump", "fan", "crane", "conveyor"] as const;
export const VARIANTS = ["01", "02", "04", "07", "31", "34", "37", "040C", "040S"] as const;
export const IP_PREFS = ["IP21", "IP55", "IP66"] as const;
export const INSULATIONS = ["PVC", "XLPE"] as const;
export const INSTALLS = ["air", "tray", "conduit", "buried"] as const;

/** Numeric bounds that already exist as min/max on the /vsd inputs. */
export const VSD_BOUNDS = {
  ambient: { min: 10, max: 55, unit: "°C" },
  altitude: { min: 0, max: 5000, unit: "m" },
  deltaT: { min: 5, max: 25, unit: "K" },
} as const;

// ── /vsd ────────────────────────────────────────────────────────────────────

export interface VsdRaw {
  motorKw: unknown;
  voltage: unknown;
  app: unknown;
  ambient: unknown;
  altitude: unknown;
  deltaT: unknown;
  variant: unknown;
  ipPref: unknown;
}

export type VsdField = keyof VsdRaw;

export interface VsdValues {
  motorKw: number;
  voltage: (typeof VSD_VOLTAGES)[number];
  app: (typeof VSD_APPS)[number];
  ambientC: number;
  altitudeM: number;
  panelDeltaT: number;
  variant: (typeof VARIANTS)[number];
  ipPreference: (typeof IP_PREFS)[number];
}

export type GuardResult<F extends string, V> =
  | { ok: true; errors: Partial<Record<F, FieldError>>; values: V }
  | { ok: false; errors: Partial<Record<F, FieldError>>; values: null };

export function validateVsdInputs(raw: VsdRaw): GuardResult<VsdField, VsdValues> {
  const errors: Partial<Record<VsdField, FieldError>> = {};
  const b = VSD_BOUNDS;

  const kw = power(raw.motorKw);
  const voltage = oneOf(raw.voltage, VSD_VOLTAGES);
  const app = oneOf(raw.app, VSD_APPS);
  const ambient = inRange(raw.ambient, b.ambient.min, b.ambient.max);
  const altitude = inRange(raw.altitude, b.altitude.min, b.altitude.max);
  const deltaT = inRange(raw.deltaT, b.deltaT.min, b.deltaT.max);
  const variant = oneOf(raw.variant, VARIANTS);
  const ip = oneOf(raw.ipPref, IP_PREFS);

  if ("error" in kw) errors.motorKw = kw.error;
  if ("error" in voltage) errors.voltage = voltage.error;
  if ("error" in app) errors.app = app.error;
  if ("error" in ambient) errors.ambient = ambient.error;
  if ("error" in altitude) errors.altitude = altitude.error;
  if ("error" in deltaT) errors.deltaT = deltaT.error;
  if ("error" in variant) errors.variant = variant.error;
  if ("error" in ip) errors.ipPref = ip.error;

  if (
    "error" in kw || "error" in voltage || "error" in app || "error" in ambient ||
    "error" in altitude || "error" in deltaT || "error" in variant || "error" in ip
  ) {
    return { ok: false, errors, values: null };
  }
  return {
    ok: true,
    errors,
    values: {
      motorKw: kw.n,
      voltage: voltage.v,
      app: app.v,
      ambientC: ambient.n,
      altitudeM: altitude.n,
      panelDeltaT: deltaT.n,
      variant: variant.v,
      ipPreference: ip.v,
    },
  };
}

/** Calculation input for /vsd. Values pass through unchanged from the validator. */
export function vsdInputFrom(v: VsdValues, dutyHeavy: boolean): VsdInput {
  return {
    motorKw: v.motorKw,
    voltage: Number(v.voltage) as Voltage,
    app: v.app,
    dutyHeavy,
    panelDeltaT: v.panelDeltaT,
    ambientC: v.ambientC,
    altitudeM: v.altitudeM,
    variant: v.variant,
    ipPreference: v.ipPreference,
  };
}

// ── /unified ────────────────────────────────────────────────────────────────

export interface UnifiedRaw {
  motorKw: unknown;
  motorAmps: unknown;
  voltage: unknown;
  app: unknown;
  variant: unknown;
  ipPref: unknown;
  cableLen: unknown;
  insulation: unknown;
  install: unknown;
  ambient: unknown;
  fault: unknown;
}

export type UnifiedField = keyof UnifiedRaw;

/** Fields shown on wizard step 1; the rest are on step 2. */
export const UNIFIED_STEP1_FIELDS: readonly UnifiedField[] = [
  "motorKw", "motorAmps", "voltage", "app", "variant", "ipPref",
];
export const UNIFIED_STEP2_FIELDS: readonly UnifiedField[] = [
  "cableLen", "insulation", "install", "ambient", "fault",
];

export interface UnifiedValues {
  motorKw: number;
  /** undefined when the optional FLA field is empty (the kW estimate is used) */
  motorAmps: number | undefined;
  voltage: 380 | 400 | 415 | 480;
  app: (typeof UNIFIED_APPS)[number];
  variant: (typeof VARIANTS)[number];
  ipPreference: (typeof IP_PREFS)[number];
  cableLengthM: number;
  cableInsulation: (typeof INSULATIONS)[number];
  cableInstall: (typeof INSTALLS)[number];
  ambientC: number;
  faultCurrentKa: number;
}

export function validateUnifiedInputs(raw: UnifiedRaw): GuardResult<UnifiedField, UnifiedValues> {
  const errors: Partial<Record<UnifiedField, FieldError>> = {};

  const kw = power(raw.motorKw);
  if ("error" in kw) errors.motorKw = kw.error;

  // Manual FLA is optional: EMPTY is fine, anything else must be finite and > 0.
  // A typed 0, a negative value or NaN must not fall back to the estimate.
  let motorAmps: number | undefined;
  const flaParse = parseNumeric(raw.motorAmps);
  if (flaParse.state === "empty") {
    motorAmps = undefined;
  } else if (flaParse.state === "ok" && flaParse.n > 0) {
    motorAmps = flaParse.n;
  } else {
    errors.motorAmps = { code: "fla" };
  }

  const voltage = oneOf(raw.voltage, UNIFIED_VOLTAGES);
  if ("error" in voltage) errors.voltage = voltage.error;
  const app = oneOf(raw.app, UNIFIED_APPS);
  if ("error" in app) errors.app = app.error;
  const variant = oneOf(raw.variant, VARIANTS);
  if ("error" in variant) errors.variant = variant.error;
  const ip = oneOf(raw.ipPref, IP_PREFS);
  if ("error" in ip) errors.ipPref = ip.error;

  const cable = positive(raw.cableLen);
  if ("error" in cable) errors.cableLen = cable.error;
  const insulation = oneOf(raw.insulation, INSULATIONS);
  if ("error" in insulation) errors.insulation = insulation.error;
  const install = oneOf(raw.install, INSTALLS);
  if ("error" in install) errors.install = install.error;

  // Ambient: finite only. EMPTY is invalid (it used to become 0 degC). The valid
  // range is an open engineering decision, so no min/max is enforced here.
  const ambientParse = parseNumeric(raw.ambient);
  let ambientC = 0;
  if (ambientParse.state === "ok") ambientC = ambientParse.n;
  else errors.ambient = { code: "required" };

  const fault = positive(raw.fault);
  if ("error" in fault) errors.fault = fault.error;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, values: null };
  }
  return {
    ok: true,
    errors,
    values: {
      motorKw: (kw as { n: number }).n,
      motorAmps,
      voltage: Number((voltage as { v: string }).v) as UnifiedValues["voltage"],
      app: (app as { v: UnifiedValues["app"] }).v,
      variant: (variant as { v: UnifiedValues["variant"] }).v,
      ipPreference: (ip as { v: UnifiedValues["ipPreference"] }).v,
      cableLengthM: (cable as { n: number }).n,
      cableInsulation: (insulation as { v: UnifiedValues["cableInsulation"] }).v,
      cableInstall: (install as { v: UnifiedValues["cableInstall"] }).v,
      ambientC,
      faultCurrentKa: (fault as { n: number }).n,
    },
  };
}

/** Calculation input for /unified. Panel dT stays fixed at 10 K, as before. */
export function unifiedInputFrom(v: UnifiedValues, dutyHeavy: boolean): UnifiedInput {
  return {
    motorKw: v.motorKw,
    motorAmps: v.motorAmps,
    voltage: v.voltage,
    app: v.app,
    dutyHeavy,
    cableLengthM: v.cableLengthM,
    cableInsulation: v.cableInsulation,
    cableInstall: v.cableInstall,
    ambientC: v.ambientC,
    faultCurrentKa: v.faultCurrentKa,
    panelDeltaT: 10,
    driveVariant: v.variant,
    ipPreference: v.ipPreference,
  };
}

/** Errors that belong to the given wizard step only. */
export function errorsForFields<F extends string>(
  errors: Partial<Record<F, FieldError>>,
  fields: readonly F[],
): Partial<Record<F, FieldError>> {
  const out: Partial<Record<F, FieldError>> = {};
  for (const f of fields) if (errors[f]) out[f] = errors[f];
  return out;
}
