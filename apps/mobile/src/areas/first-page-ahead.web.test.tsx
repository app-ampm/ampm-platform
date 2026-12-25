import type { MeResponse } from "@ampm/core";

import { CLIENT, STAFF } from "../features/account/account.fixtures";
import { ok, renderWithApi } from "../test/api";
import { act, waitFor } from "../test/render";
import { FirstPageAhead } from "./first-page-ahead.web";

/* What a browser fetches before the first page asks for it (D-351). */

let mockPathname = "/";
let mockSignedIn = true;
const mockAsked: string[] = [];
const kept = new Map<string, string>();

jest.mock("expo-router", () => ({ usePathname: () => mockPathname }));
jest.mock("@/lib/session", () => ({ useIsSignedIn: () => mockSignedIn }));
jest.mock("./preload-side", () => ({
  preloadSection: ({ side, section }: { side: string; section: string }) =>
    mockAsked.push(`${side} ${section}`),
  preloadSide: (side: string) => mockAsked.push(`${side} home`),
  preloadRest: (side: string) => mockAsked.push(`${side} rest`),
}));

/** Opens the app at an address; what it asked for, before and after `/me` answered. */
async function open(pathname: string, person: MeResponse = STAFF) {
  mockPathname = pathname;
  let answer = (): void => undefined;
  const asked = new Promise<void>((resolve) => (answer = resolve));
  const me = jest.fn(async () => {
    await asked;
    return ok(person);
  });
  await renderWithApi(<FirstPageAhead />, me);
  return { me, atOnce: [...mockAsked], answer: () => act(async () => answer()) };
}

beforeEach(() => {
  mockSignedIn = true;
  mockAsked.length = 0;
  kept.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    },
  });
});
afterEach(() => jest.useRealTimers());

describe("the first page of a visit", () => {
  it("has its section and the person asked for at the same time", async () => {
    const { atOnce, me } = await open("/leads/018f");
    expect(atOnce).toEqual(["staff clients"]);
    expect(me).toHaveBeenCalledTimes(1);
  });

  it("is a guess at the front door, from who was here last, put right by the answer", async () => {
    expect((await open("/")).atOnce).toEqual([]);
    kept.set("ampm.side", "staff");
    const { atOnce, answer } = await open("/", CLIENT);
    expect(atOnce).toEqual(["staff home"]);
    await answer();
    await waitFor(() => expect(mockAsked).toEqual(["staff home", "client home"]));
    expect(kept.get("ampm.side")).toBe("client");
  });

  it("is followed by the rest of the person's side, once it has had the line to itself", async () => {
    jest.useFakeTimers();
    const { answer } = await open("/home");
    await answer();
    await act(async () => jest.advanceTimersByTime(1500));
    expect(mockAsked).toEqual(["staff home", "staff home"]);
    await act(async () => jest.advanceTimersByTime(2000));
    expect(mockAsked.at(-1)).toBe("staff rest");
  });

  it("asks for nothing on the way in: signed out, or at sign-in with a token just refused", async () => {
    expect((await open("/sign-in")).me).not.toHaveBeenCalled();
    mockSignedIn = false;
    const { atOnce, me } = await open("/leads");
    expect(atOnce).toEqual([]);
    expect(me).not.toHaveBeenCalled();
  });

  it("makes no guess where the browser keeps nothing", async () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new Error("The storage is closed");
      },
    });
    const { atOnce, answer } = await open("/");
    expect(atOnce).toEqual([]);
    await answer();
    await waitFor(() => expect(mockAsked).toEqual(["staff home"]));
  });
});
