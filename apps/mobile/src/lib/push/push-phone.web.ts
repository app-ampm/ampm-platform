import type { PushPhone } from "./push-phone.types";

/** The browser receives no pushes: the cards stay hidden and nothing registers (D-246). */
export const PUSH_PHONE: PushPhone = {
  isSupported: false,
  permission: () => Promise.resolve("blocked"),
  ask: () => Promise.resolve("blocked"),
  registration: () => Promise.reject(new Error("The web app receives no pushes")),
  forget: () => Promise.resolve(),
  readChoice: () => Promise.resolve(null),
  keepChoice: () => Promise.resolve(),
};

/** No push is ever tapped in the browser. */
export function useTappedPush(): unknown {
  return null;
}

export function clearTappedPush(): void {
  // Nothing to clear: see useTappedPush.
}
