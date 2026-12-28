import { describe, expect, it } from "vitest";

import { showModalOnce, type ModalDialog } from "./modal";

// Mimics an engine where showModal() on an open dialog throws.
const strictDialog = (): ModalDialog & { calls: number } => {
  const d = {
    open: false,
    calls: 0,
    showModal() {
      if (d.open) throw new DOMException("already open", "InvalidStateError");
      d.calls += 1;
      d.open = true;
    },
  };
  return d;
};

describe("showModalOnce", () => {
  it("opens a closed dialog", () => {
    const d = strictDialog();
    expect(showModalOnce(d)).toBe(true);
    expect(d.open).toBe(true);
  });

  it("is a no-op when the dialog is already open (effect re-run)", () => {
    const d = strictDialog();
    showModalOnce(d);
    expect(() => showModalOnce(d)).not.toThrow();
    expect(showModalOnce(d)).toBe(false);
    expect(d.calls).toBe(1);
  });

  it("reopens after the dialog was closed", () => {
    const d = strictDialog();
    showModalOnce(d);
    d.open = false;
    expect(showModalOnce(d)).toBe(true);
    expect(d.calls).toBe(2);
  });

  it("ignores a missing dialog ref", () => {
    expect(showModalOnce(null)).toBe(false);
    expect(showModalOnce(undefined)).toBe(false);
  });
});
