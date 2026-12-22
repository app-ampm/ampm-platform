import { Keyboard, Platform } from "react-native";

import { act } from "./render";

type Listener = Parameters<typeof Keyboard.addListener>[1];

/** Takes over the phone's keyboard events until `jest.restoreAllMocks()`, so a test can raise and drop it. */
export function mockKeyboard({ top, bottom, width }: Record<"top" | "bottom" | "width", number>) {
  const listeners = new Map<string, Listener>();
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    listeners.set(name, listener as Listener);
    return { remove: () => undefined } as ReturnType<typeof Keyboard.addListener>;
  });
  const endCoordinates = { screenX: 0, screenY: top, width, height: bottom - top };
  // iOS says so before the keyboard moves, Android once it has.
  const send = (event: "Show" | "Hide") =>
    act(async () => {
      const name = `keyboard${Platform.OS === "ios" ? "Will" : "Did"}${event}`;
      listeners.get(name)?.({ duration: 0, easing: "keyboard", endCoordinates });
    });
  return { show: () => send("Show"), hide: () => send("Hide") };
}
