// The web reader by its own name: Jest runs as iOS, where "./use-link-token" is the native one.
import { renderHook } from "@testing-library/react-native";

import { firstToken, tokenInFragment } from "./link-token";
import { useLinkToken } from "./use-link-token.web";

describe("link tokens (D-232)", () => {
  it("reads the fragment's token, decoded, and the first non-blank query value", () => {
    expect(tokenInFragment("#token=abc%2B1")).toBe("abc+1");
    expect(tokenInFragment("ampm://activate#token=abc")).toBe("abc");
    expect(tokenInFragment("https://app.test/activate?token=abc")).toBeUndefined();
    expect(tokenInFragment("#token=%20")).toBeUndefined();
    expect(firstToken([" ", "second", "third"])).toBe("second");
    expect(firstToken(undefined)).toBeUndefined();
  });

  describe("on the web", () => {
    const replaceState = jest.fn();
    const place = (hash: string) => {
      Object.defineProperty(globalThis, "location", {
        value: { hash, pathname: "/activate", search: "" },
        configurable: true,
      });
      Object.defineProperty(globalThis, "history", {
        value: { state: { key: "k" }, replaceState },
        configurable: true,
      });
    };

    afterEach(() => {
      replaceState.mockReset();
      Reflect.deleteProperty(globalThis, "location");
      Reflect.deleteProperty(globalThis, "history");
    });

    it("takes the fragment's token and clears it from the address, keeping its own copy", async () => {
      place("#token=inv_123");
      const hook = await renderHook(() => useLinkToken(undefined));
      expect(hook.result.current).toBe("inv_123");
      expect(replaceState).toHaveBeenCalledWith({ key: "k" }, "", "/activate");
      await hook.rerender(undefined);
      expect(hook.result.current).toBe("inv_123");
      expect(replaceState).toHaveBeenCalledTimes(1);
    });

    it("still takes a link sent with the token in the query, leaving the address alone", async () => {
      place("");
      const hook = await renderHook(() => useLinkToken("old_456"));
      expect(hook.result.current).toBe("old_456");
      expect(replaceState).not.toHaveBeenCalled();
    });
  });
});
