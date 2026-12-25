import { Platform } from "react-native";

import { renderHook } from "../test/render";
import { useListTop } from "./use-list-top";

const scrollIntoView = jest.fn();

/** A list whose first row is this far down the window, in a browser. */
async function listAt(top: number) {
  const hook = await renderHook(({ shown }: { shown: string }) => useListTop(shown), {
    initialProps: { shown: "all" },
  });
  const element = { getBoundingClientRect: () => ({ top }), scrollIntoView };
  hook.result.current.current = element as never;
  return hook;
}

describe("useListTop", () => {
  const os = Platform.OS;
  beforeEach(() => {
    scrollIntoView.mockReset();
    Platform.OS = "web";
  });
  afterEach(() => {
    Platform.OS = os;
  });

  it("goes back to the first row when another kind is picked further down", async () => {
    const { rerender } = await listAt(-900);
    await rerender({ shown: "all" });
    expect(scrollIntoView).not.toHaveBeenCalled();
    await rerender({ shown: "hotels" });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("stays where it is while the first row is in the window, and in the app", async () => {
    const inSight = await listAt(200);
    await inSight.rerender({ shown: "hotels" });
    Platform.OS = "ios";
    const inApp = await listAt(-900);
    await inApp.rerender({ shown: "hotels" });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
