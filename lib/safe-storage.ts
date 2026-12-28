// Web Storage can throw: blocked cookies, private modes, sandboxed frames and
// quota errors all raise on access, read or write. Callers here only treat
// storage as a convenience, so every failure degrades to "nothing stored".

export type StorageGetter = () => Pick<Storage, "getItem" | "setItem"> | null | undefined;

export function readItem(getStorage: StorageGetter, key: string): string | null {
  try {
    return getStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeItem(getStorage: StorageGetter, key: string, value: string): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

const local: StorageGetter = () => window.localStorage;
const session: StorageGetter = () => window.sessionStorage;

export const readLocal = (key: string) => readItem(local, key);
export const writeLocal = (key: string, value: string) => writeItem(local, key, value);
export const readSession = (key: string) => readItem(session, key);
export const writeSession = (key: string, value: string) => writeItem(session, key, value);
