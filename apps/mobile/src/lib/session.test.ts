import * as SecureStore from "expo-secure-store";

import { act, renderHook } from "../test/render";
import { getAccessToken, restoreLocalSession, setAccessToken, useIsSignedIn } from "./session";

// Jest runs the app as iOS, so the session keeps its token in the secure store (token-store.native).
const getItem = jest.mocked(SecureStore.getItemAsync);
const setItem = jest.mocked(SecureStore.setItemAsync);
const deleteItem = jest.mocked(SecureStore.deleteItemAsync);

beforeEach(async () => {
  setAccessToken(null);
  await Promise.resolve();
  jest.clearAllMocks();
});

describe("useIsSignedIn", () => {
  it("renders again each time the token is stored or dropped", async () => {
    const { result } = await renderHook(() => useIsSignedIn());
    expect(result.current).toBe(false);
    await act(() => setAccessToken("signed-in-token"));
    expect(result.current).toBe(true);
    expect(getAccessToken()).toBe("signed-in-token");
    await act(() => setAccessToken(null));
    expect(result.current).toBe(false);
    expect(getAccessToken()).toBeNull();
  });
});

describe("keeping the token on the device (D-231)", () => {
  it("keeps a remembered token in the secure store", async () => {
    setAccessToken("remembered", "device");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(setItem).toHaveBeenCalledWith("ampm.devToken", "remembered");
  });

  it("keeps an unremembered token in memory only, forgetting any kept one", async () => {
    setAccessToken("this-visit", "session");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(deleteItem).toHaveBeenCalledWith("ampm.devToken");
    expect(setItem).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("this-visit");
  });
});

describe("restoreLocalSession", () => {
  it("restores a kept token after a restart and re-renders readers", async () => {
    getItem.mockResolvedValueOnce("persisted-token");
    const { result } = await renderHook(() => useIsSignedIn());
    expect(result.current).toBe(false);
    await act(() => restoreLocalSession());
    expect(result.current).toBe(true);
    expect(getAccessToken()).toBe("persisted-token");
  });

  it("is a no-op when nothing was kept", async () => {
    await restoreLocalSession();
    expect(getAccessToken()).toBeNull();
  });
});
