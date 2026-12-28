import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import VsdPage from "@/app/(tools)/vsd/vsd-client";
import UnifiedPage from "@/app/(tools)/unified/unified-client";
import FieldKwAmp from "@/components/calc/FieldKwAmp";
import FieldNumber from "@/components/calc/FieldNumber";
import ResultCard from "@/components/calc/ResultCard";
import { sizeVsd } from "@/lib/calc/vsd";
import { sizeMotorStarter } from "@/lib/calc/unified";
import { T } from "@/lib/i18n";

// The pages render in Indonesian during SSR (useLang server snapshot), so the
// expected strings come from T.id. English is covered in input-guard.test.ts.
//
// These tests render the page in the state that a press of the primary button
// leaves behind for invalid input (`initial.submitted: true`). The repo has no
// DOM test environment, and no dependency may be added, so the click itself is
// exercised in the browser run (see the evidence on the task), not here.

const PRODUCT = /ACQ580|ACS880|ACS580|ACH580|ACS380|5SY|5SL|3VA|3VJ|NYY/g;
// A catalog part code or breaker/cable designation, as opposed to the
// family names that appear in static page copy (subtitle, concept, hints, the
// "NYY" cable option label). Static copy is compared against the pristine page.
const PART_CODE = /(ACQ580|ACS880|ACS580|ACH580|ACS380)-\d|5SY\d|5SL\d|3VA\d|3VJ\d/;

const body = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "");
const productHits = (html: string) => body(html).match(PRODUCT) ?? [];
const text = (html: string) => body(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const vsdPristine = renderToStaticMarkup(<VsdPage />);
const uniPristine = renderToStaticMarkup(<UnifiedPage />);
const uniPristineStep2 = renderToStaticMarkup(<UnifiedPage initial={{ step: 2 }} />);

/** Result-only markers: present when a recommendation is on screen. */
function expectNoResult(html: string) {
  const t = text(html);
  expect(t).not.toContain(T.id.common.resultLabel);
  expect(t).not.toContain("Calculated per");
  expect(t).not.toContain("COMPLIANT");
  expect(t).not.toMatch(PART_CODE);
  expect(t).not.toContain("Export BOQ");
  expect(t).not.toContain(T.id.unified.resTitle);
  expect(t).not.toContain(T.id.unified.resCable);
  expect(t).not.toContain(T.id.unified.resBreaker);
}

describe("test sanity: the assertions can fail", () => {
  it("positive control: a real result does contain part codes and the markers", () => {
    const r = sizeVsd({
      motorKw: 22, voltage: 400, app: "pump", dutyHeavy: false, panelDeltaT: 12,
      ambientC: 40, altitudeM: 0, variant: "01", ipPreference: "IP21",
    });
    const html = renderToStaticMarkup(
      <ResultCard title="x" rows={[{ label: "Part", value: r.partCode }]} />,
    );
    expect(text(html)).toMatch(PART_CODE);
    expect(text(html)).toContain(T.id.common.resultLabel);

    const u = sizeMotorStarter({
      motorKw: 7.5, voltage: 400, app: "pump", dutyHeavy: false, cableLengthM: 30,
      cableInsulation: "PVC", cableInstall: "tray", ambientC: 35, faultCurrentKa: 10,
      panelDeltaT: 10, driveVariant: "01", ipPreference: "IP21",
    });
    expect(u.breaker.partCode).toMatch(PART_CODE);
  });

  it("the pristine pages carry family names only in static copy, no part codes", () => {
    expect(productHits(vsdPristine).length).toBeGreaterThan(0); // subtitle / hints
    expect(text(vsdPristine)).not.toMatch(PART_CODE);
    expectNoResult(vsdPristine);
    expect(text(uniPristine)).not.toMatch(PART_CODE);
  });
});

describe("/vsd component: invalid input renders a prompt and no product", () => {
  const cases: Array<[string, Record<string, string>, string]> = [
    ["E1 kW empty (state 0.00)", { motorKw: "0.00" }, T.id.vsd.errKw],
    ["kW empty string", { motorKw: "" }, T.id.vsd.errKw],
    ["Z1 kW 0", { motorKw: "0" }, T.id.vsd.errKw],
    ["N1 kW -1", { motorKw: "-1" }, T.id.vsd.errKw],
    ["X1 kW abc", { motorKw: "abc" }, T.id.vsd.errKw],
    ["X1 kW 1e309", { motorKw: "1e309" }, T.id.vsd.errKw],
    ["R1 ambient 9", { ambient: "9" }, T.id.vsd.errRange(10, 55, "°C")],
    ["R1 ambient 56", { ambient: "56" }, T.id.vsd.errRange(10, 55, "°C")],
    ["R1 ambient empty", { ambient: "" }, T.id.vsd.errRange(10, 55, "°C")],
    ["R3 altitude 5001", { altitude: "5001" }, T.id.vsd.errRange(0, 5000, "m")],
    ["R4 panel dT 4", { deltaT: "4" }, T.id.vsd.errRange(5, 25, "K")],
    ["R4 panel dT 26", { deltaT: "26" }, T.id.vsd.errRange(5, 25, "K")],
    ["voltage restored as 230", { voltage: "230" }, T.id.vsd.errOption],
  ];

  it.each(cases)("%s", (_name, inputs, message) => {
    const html = renderToStaticMarkup(<VsdPage initial={{ inputs, submitted: true }} />);
    const t = text(html);
    // must show
    expect(t).toContain(message);
    expect(t).toContain(T.id.vsd.promptFix);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-live="polite"');
    // the input points at its message
    const describedBy = [...html.matchAll(/aria-invalid="true"[^>]*?aria-describedby="([^"]+)"|aria-describedby="([^"]+)"[^>]*?aria-invalid="true"/g)]
      .map((m) => m[1] ?? m[2]);
    expect(describedBy.length).toBeGreaterThan(0);
    const messageId = describedBy[0].split(" ").pop()!;
    expect(html).toMatch(new RegExp(`id="${messageId}"[^>]*aria-live="polite"[^>]*>.*?${message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    // focus is not moved
    expect(html).not.toMatch(/autofocus/i);
    // must be absent: any result, the standards row, the audit footer, part codes
    expectNoResult(html);
    // the product names that remain are exactly the static copy of the pristine page
    expect(productHits(html)).toEqual(productHits(vsdPristine));
  });

  it("does not flag anything before a calculation was attempted", () => {
    const html = renderToStaticMarkup(<VsdPage initial={{ inputs: { motorKw: "-1" } }} />);
    expect(html).not.toContain('aria-invalid="true"');
    expect(text(html)).not.toContain(T.id.vsd.promptFix);
  });

  it.each(["22", "0.75", "55", "1000", "99999"])("valid kW %s shows no error", (kw) => {
    const html = renderToStaticMarkup(<VsdPage initial={{ inputs: { motorKw: kw }, submitted: true }} />);
    expect(html).not.toContain('aria-invalid="true"');
    expect(text(html)).not.toContain(T.id.vsd.promptFix);
  });
});

describe("FieldKwAmp unit switch wording", () => {
  const error = { kw: T.id.vsd.errKw, a: T.id.vsd.errAmps };
  const render = (mode: "a" | "kw") =>
    renderToStaticMarkup(
      <FieldKwAmp label="Daya" voltage={400} defaultMode={mode} defaultKw={0} onChange={() => {}} error={error} />,
    );

  it("kW mode shows the kW message, A mode shows the amps message", () => {
    expect(text(render("kw"))).toContain(T.id.vsd.errKw);
    expect(text(render("kw"))).not.toContain(T.id.vsd.errAmps);
    expect(text(render("a"))).toContain(T.id.vsd.errAmps);
    expect(text(render("a"))).not.toContain(T.id.vsd.errKw);
  });

  it("renders an empty live region and no aria-invalid while valid; nothing when not guarded", () => {
    const valid = renderToStaticMarkup(
      <FieldKwAmp label="Daya" voltage={400} defaultKw={22} onChange={() => {}} error={null} />,
    );
    expect(valid).toContain('aria-live="polite"');
    expect(valid).not.toContain("aria-invalid");
    const unguarded = renderToStaticMarkup(
      <FieldKwAmp label="Daya" voltage={400} defaultKw={22} onChange={() => {}} />,
    );
    expect(unguarded).not.toContain("aria-live");
    expect(unguarded).not.toContain("aria-invalid");
  });

  it("FieldNumber stays unchanged for pages that do not pass `error`", () => {
    const html = renderToStaticMarkup(<FieldNumber label="x" value="1" onChange={() => {}} hint="h" />);
    expect(html).not.toContain("aria-live");
    expect(html).not.toContain("aria-invalid");
  });
});

describe("/unified component: invalid input renders a prompt and no product", () => {
  const step1: Array<[string, Record<string, string>, string]> = [
    ["E2 kW empty", { motorKw: "" }, T.id.unified.errKw],
    ["Z2 kW 0", { motorKw: "0" }, T.id.unified.errKw],
    ["N2 kW -1", { motorKw: "-1" }, T.id.unified.errKw],
    ["X2 kW restored as -1", { motorKw: "-1" }, T.id.unified.errKw],
    ["F1 FLA -1.9", { motorKw: "7.5", motorAmps: "-1.9" }, T.id.unified.errFla],
    ["F1 FLA -5", { motorKw: "7.5", motorAmps: "-5" }, T.id.unified.errFla],
    ["F1 FLA 0", { motorKw: "7.5", motorAmps: "0" }, T.id.unified.errFla],
    ["F1 FLA abc", { motorKw: "7.5", motorAmps: "abc" }, T.id.unified.errFla],
  ];

  it.each(step1)("step 1: %s stays on step 1 with a prompt", (_n, inputs, message) => {
    const html = renderToStaticMarkup(<UnifiedPage initial={{ inputs, step: 1, submitted: true }} />);
    const t = text(html);
    expect(t).toContain(message);
    expect(t).toContain(T.id.unified.promptFix);
    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toMatch(/autofocus/i);
    expectNoResult(html);
    expect(productHits(html)).toEqual(productHits(uniPristine));
    expect(t).not.toContain("-1.9");
    if (inputs.motorKw === "7.5") expect(t).toContain("(FLA: 14.2 A)"); // valid kW keeps its hint
    else expect(t).not.toContain("(FLA:"); // invalid kW: no estimated current
  });

  it("FLA hint carries no number for invalid kW, and is unchanged for valid kW", () => {
    for (const motorKw of ["", "0", "-1", "abc"]) {
      const t = text(renderToStaticMarkup(<UnifiedPage initial={{ inputs: { motorKw } }} />));
      expect(t).not.toContain("(FLA:");
    }
    expect(text(uniPristine)).toContain("(FLA: 14.2 A)"); // 7.5 kW @ 400 V, as on a48cb7f
  });

  const step2: Array<[string, Record<string, string>, string]> = [
    ["C1 cable 0", { cableLen: "0" }, T.id.unified.errPositive("m")],
    ["C1 cable -10", { cableLen: "-10" }, T.id.unified.errPositive("m")],
    ["C1 cable empty", { cableLen: "" }, T.id.unified.errPositive("m")],
    ["C2 fault 0", { fault: "0" }, T.id.unified.errPositive("kA")],
    ["C2 fault -1", { fault: "-1" }, T.id.unified.errPositive("kA")],
    ["C2 fault empty", { fault: "" }, T.id.unified.errPositive("kA")],
    ["A1 ambient empty", { ambient: "" }, T.id.unified.errRequired],
    ["A1 ambient abc", { ambient: "abc" }, T.id.unified.errRequired],
  ];

  it.each(step2)("step 2: %s stays on step 2 with a prompt", (_n, inputs, message) => {
    const html = renderToStaticMarkup(<UnifiedPage initial={{ inputs, step: 2, submitted: true }} />);
    const t = text(html);
    expect(t).toContain(message);
    expect(t).toContain(T.id.unified.promptFix);
    expect(html).toContain('aria-invalid="true"');
    expectNoResult(html);
    expect(productHits(html)).toEqual(productHits(uniPristineStep2));
  });

  it("A2: ambient -5 and 80 are valid input", () => {
    for (const ambient of ["-5", "80"]) {
      const html = renderToStaticMarkup(<UnifiedPage initial={{ inputs: { ambient }, step: 2, submitted: true }} />);
      expect(html).not.toContain('aria-invalid="true"');
      expect(text(html)).not.toContain(T.id.unified.promptFix);
    }
  });

  it("an error on step 2 is not shown while step 1 is on screen", () => {
    const html = renderToStaticMarkup(<UnifiedPage initial={{ inputs: { cableLen: "0" }, step: 1, submitted: true }} />);
    expect(html).not.toContain('aria-invalid="true"');
  });
});
