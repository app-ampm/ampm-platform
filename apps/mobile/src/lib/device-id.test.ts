import * as SecureStore from "expo-secure-store";

// Jest runs as iOS: "./device-id" is the native store, the web one is tested by its own name.
import { DEVICE_IDS as nativeIds } from "./device-id";
import { DEVICE_IDS as webIds } from "./device-id.web";

jest.mock("expo-secure-store", () => {
  const kept = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => kept.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      kept.set(key, value);
    }),
  };
});

describe("the device id store (D-232)", () => {
  it("on a phone, keeps the id in the secure store and reads it back from memory", async () => {
    expect(await nativeIds.read()).toBeNull();
    await nativeIds.keep("d".repeat(43));
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("ampm.deviceId", "d".repeat(43));
    expect(await nativeIds.read()).toBe("d".repeat(43));
    expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(1);
  });

  it("in a browser, keeps it in localStorage, and copes with storage refused", () => {
    const kept = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
      },
      configurable: true,
    });
    expect(webIds.read()).toBeNull();
    void webIds.keep("w".repeat(43));
    expect(webIds.read()).toBe("w".repeat(43));
    Object.defineProperty(globalThis, "localStorage", {
      get: () => {
        throw new Error("SecurityError");
      },
      configurable: true,
    });
    expect(webIds.read()).toBeNull();
    expect(() => webIds.keep("x".repeat(43))).not.toThrow();
    Reflect.deleteProperty(globalThis, "localStorage");
  });
});
