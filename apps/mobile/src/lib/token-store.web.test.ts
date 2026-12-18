// The web build's store by its own name: Jest runs as iOS, where "./token-store" is the native one.
import { readStoredToken, storeToken } from "./token-store.web";

/** A minimal in-memory Storage, standing in for the browser's under Jest. */
function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

beforeEach(() => {
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, name, {
      value: memoryStorage(),
      configurable: true,
      writable: true,
    });
  }
});

describe("the web token store (D-231)", () => {
  it("keeps a remembered token across browser restarts (localStorage)", async () => {
    storeToken("k", "remembered", "device");
    expect(globalThis.localStorage.getItem("k")).toBe("remembered");
    expect(globalThis.sessionStorage.getItem("k")).toBeNull();
    expect(await readStoredToken("k")).toBe("remembered");
  });

  it("keeps an unremembered token for the tab only (sessionStorage), dropping a remembered one", async () => {
    storeToken("k", "remembered", "device");
    storeToken("k", "this-visit", "session");
    expect(globalThis.localStorage.getItem("k")).toBeNull();
    expect(await readStoredToken("k")).toBe("this-visit");
  });

  it("forgets the token everywhere on sign-out", async () => {
    storeToken("k", "remembered", "device");
    storeToken("k", null, "device");
    expect(await readStoredToken("k")).toBeNull();
  });
});
