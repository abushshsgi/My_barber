import { beforeEach } from "vitest";

function createLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    key(index: number) {
      const keys = [...store.keys()];
      return keys[index] ?? null;
    },
    get length() {
      return store.size;
    },
  };
}

const localStorage = createLocalStorage();
Object.defineProperty(globalThis, "localStorage", {
  value: localStorage,
  configurable: true,
});

if (typeof globalThis.window === "undefined") {
  Object.defineProperty(globalThis, "window", {
    value: globalThis,
    configurable: true,
  });
}
Object.defineProperty(globalThis.window, "localStorage", {
  value: localStorage,
  configurable: true,
});

beforeEach(() => {
  localStorage.clear();
});