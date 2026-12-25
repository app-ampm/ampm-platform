import { Keyboard, Platform } from "react-native";

import { act, type screen } from "./render";

type Listener = Parameters<typeof Keyboard.addListener>[1];

/** What a phone says as the keyboard comes and goes: iOS before it moves, Android once it has. */
const eventsOf = (change: "Show" | "Hide"): readonly string[] =>
  Platform.OS === "ios"
    ? ["keyboardWillChangeFrame", `keyboardWill${change}`]
    : [`keyboardDid${change}`];

/** Takes over the phone's keyboard events until `jest.restoreAllMocks()`, so a test can raise and drop it. */
export function mockKeyboard({ top, bottom, width }: Record<"top" | "bottom" | "width", number>) {
  const listeners = new Map<string, Set<Listener>>();
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    const heard = listeners.get(name) ?? new Set();
    listeners.set(name, heard.add(listener as Listener));
    return { remove: () => heard.delete(listener as Listener) } as unknown as ReturnType<
      typeof Keyboard.addListener
    >;
  });
  // It keeps its height as it goes: only its top moves, to the foot of the window.
  const send = (names: readonly string[], screenY: number) =>
    act(async () => {
      const endCoordinates = { screenX: 0, screenY, width, height: bottom - top };
      for (const name of names)
        listeners
          .get(name)
          ?.forEach((listener) => listener({ duration: 0, easing: "keyboard", endCoordinates }));
    });
  return {
    /** Raises it, or changes its height while it is up. */
    show: (at = top) => send(eventsOf("Show"), at),
    /** iOS: it has come to rest, and what it moved with it. */
    settle: () => send(["keyboardDidShow"], top),
    hide: () => send(eventsOf("Hide"), bottom),
  };
}

const frames = new Map<number, FrameRequestCallback>();

/**
 * Holds the frames back until `nextFrame()`, until `jest.restoreAllMocks()`. Left to the clock, one is drawn
 * between two steps of a test on a busy machine, and what the test tells of next comes too late.
 */
export function mockFrames() {
  frames.clear();
  let last = 0;
  jest.spyOn(globalThis, "requestAnimationFrame").mockImplementation((draw) => {
    last += 1;
    frames.set(last, draw);
    return last;
  });
  jest.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
    if (typeof id === "number") frames.delete(id);
  });
}

/** Draws the next frame, after `mockFrames()`. */
export const nextFrame = () =>
  act(async () => {
    const due = [...frames.values()];
    frames.clear();
    for (const draw of due) draw(performance.now());
  });

type Element = NonNullable<ReturnType<typeof screen.queryByTestId>>;

/**
 * Gives a box the focus as a phone tells of it: every view round it hears of it, from the inside out, until
 * one keeps it to itself. `fireEvent` tells the nearest alone.
 */
export const focusIn = (box: Element) =>
  act(async () => {
    let isKept = false;
    const event = { stopPropagation: () => (isKept = true) };
    for (let at: Element | null = box; at && !isKept; at = at.parent)
      if (typeof at.type === "string")
        (at.props.onFocus as ((e: unknown) => void) | undefined)?.(event);
  });
