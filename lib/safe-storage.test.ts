import { describe, expect, it } from "vitest";

import { readItem, writeItem, type StorageGetter } from "./safe-storage";

const memory = (): StorageGetter => {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  return () => storage;
};

describe("safe storage", () => {
  it("round-trips a value", () => {
    const get = memory();
    expect(writeItem(get, "lang", "en")).toBe(true);
    expect(readItem(get, "lang")).toBe("en");
  });

  it("returns null for a missing key", () => {
    expect(readItem(memory(), "absent")).toBeNull();
  });

  it("returns null and false when there is no storage (server render)", () => {
    expect(readItem(() => undefined, "k")).toBeNull();
    expect(writeItem(() => null, "k", "v")).toBe(false);
  });

  it("does not throw when touching the storage object throws (blocked cookies)", () => {
    const blocked: StorageGetter = () => {
      throw new DOMException("denied", "SecurityError");
    };
    expect(readItem(blocked, "k")).toBeNull();
    expect(writeItem(blocked, "k", "v")).toBe(false);
  });

  it("does not throw when getItem or setItem throw (quota, private mode)", () => {
    const broken: StorageGetter = () => ({
      getItem: () => {
        throw new Error("boom");
      },
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    expect(readItem(broken, "k")).toBeNull();
    expect(writeItem(broken, "k", "v")).toBe(false);
  });
});
