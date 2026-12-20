import type { RegisterPushDevice } from "@ampm/core";

/**
 * What the phone's system says about AMPM's notifications: allowed; still to be asked (its prompt can
 * show); or refused, which only the phone's settings can undo.
 */
export type PushPermission = "granted" | "askable" | "blocked";

/** What a person answered on this phone: "on", or "off" for Not now and Turn off. */
export type PushChoice = "on" | "off";

/**
 * The phone's side of push notifications (D-246). The web has none, so everything there says no.
 * Nothing here talks to AMPM's API.
 */
export interface PushPhone {
  /** Whether this build can receive a push at all: a phone, and a build that knows its Expo project. */
  readonly isSupported: boolean;
  permission(): Promise<PushPermission>;
  /** Shows the system's prompt, which an iPhone shows once ever, and says what the person chose. */
  ask(): Promise<PushPermission>;
  /** The token Expo gives this phone. Fails without a connection. */
  registration(): Promise<RegisterPushDevice>;
  /** Stops pushes reaching this phone and clears the ones on it. Works offline and never fails. */
  forget(): Promise<void>;
  /** What this person answered here before, or null if they were never asked. Kept per person. */
  readChoice(userId: string): Promise<PushChoice | null>;
  keepChoice(userId: string, choice: PushChoice): Promise<void>;
}
