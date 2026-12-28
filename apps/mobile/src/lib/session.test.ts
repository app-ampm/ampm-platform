import * as SecureStore from "expo-secure-store";

import { act, renderHook } from "../test/render";
import { getAccessToken, restoreLocalSession, setAccessToken, useIsSignedIn } from "./session";

const mockSignedOut = jest.fn(async (): Promise<boolean> => true);
const mockForget = jest.fn(async (): Promise<boolean> => true);
jest.mock("./day-store/keeper", () => ({
  DAY_KEEPER: { forget: () => mockForget(), signedOut: () => mockSignedOut() },
}));

// An app that opened on this phone before; the first opening has its own test (token-store.native.test).
jest.mock("./first-opening.native", () => ({ isFirstOpening: () => false }));

// Jest runs the app as iOS, so the session keeps its token in the secure store (token-store.native).
const getItem = jest.mocked(SecureStore.getItemAsync);
const setItem = jest.mocked(SecureStore.setItemAsync);
const deleteItem = jest.mocked(SecureStore.deleteItemAsync);

beforeEach(async () => {
  setAccessToken(null);
  await settled();
  jest.clearAllMocks();
});

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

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
    expect(setItem).toHaveBeenCalledWith("ampm.devToken", "remembered", expect.anything());
  });

  it("keeps an unremembered token in memory only, forgetting any kept one", async () => {
    setAccessToken("this-visit", "session");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(deleteItem).toHaveBeenCalledWith("ampm.devToken");
    expect(setItem).not.toHaveBeenCalled();
    expect(getAccessToken()).toBe("this-visit");
  });
});

describe("what the phone kept of the weddings (D-412, D-413)", () => {
  it("goes before a new token is stored, so that nobody finds it under another's", async () => {
    let wiped = (_isGone: boolean): void => undefined;
    const gone = new Promise<boolean>((resolve) => (wiped = resolve));
    mockSignedOut.mockReturnValueOnce(gone);
    setAccessToken("next-person");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(setItem).not.toHaveBeenCalled();
    wiped(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(setItem).toHaveBeenCalledWith("ampm.devToken", "next-person", expect.anything());
  });

  it("keeps no token on a phone that couldn't let go of it: a restart asks them to sign in again", async () => {
    mockSignedOut.mockResolvedValueOnce(false);
    setAccessToken("next-person");
    await settled();
    expect(getAccessToken()).toBe("next-person");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("goes for good after a sign-out that the app was closed in the middle of", async () => {
    setAccessToken("leaving");
    await settled();
    mockForget.mockReturnValueOnce(new Promise(() => undefined));
    setAccessToken(null);
    await settled();
    const [, left] = setItem.mock.calls.at(-1) ?? [];
    getItem.mockResolvedValueOnce(left ?? null);
    mockForget.mockClear();
    await restoreLocalSession();
    await settled();
    expect(getAccessToken()).toBeNull();
    expect(mockForget).toHaveBeenCalledTimes(1);
    expect(deleteItem).toHaveBeenLastCalledWith("ampm.devToken");
    expect(setItem.mock.calls.at(-1)?.[1]).toBe(left);
  });

  it("goes at a start with nobody signed in: the last goodbye may not have been over", async () => {
    getItem.mockResolvedValueOnce(null);
    await restoreLocalSession();
    expect(mockSignedOut).toHaveBeenCalledTimes(1);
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
