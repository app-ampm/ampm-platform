import type { PushChoice, PushPermission } from "@/lib/push/push-phone.types";

/** What this phone allows and what the person chose on it. */
export interface PhoneAnswer {
  readonly permission: PushPermission;
  readonly choice: PushChoice | null;
}

/**
 * Where pushes stand on this phone: `unavailable` (the web, or AMPM's pushes are off), `on`, `off`, or
 * `blocked` by the phone's settings, which AMPM cannot change.
 */
export type PushStatus = "unavailable" | "on" | "off" | "blocked";

/**
 * @example
 * pushStatus({ permission: "granted", choice: "on" }, true); // "on"
 */
export function pushStatus(answer: PhoneAnswer | null, isRegistered: boolean): PushStatus {
  if (!answer) return "unavailable";
  if (answer.permission === "blocked") return "blocked";
  const isOn = answer.permission === "granted" && answer.choice === "on" && isRegistered;
  return isOn ? "on" : "off";
}

/**
 * Whether to offer notifications with the card: to someone who was never asked on this phone, and to
 * someone who said yes on an earlier install, whose phone must be asked again. Never after Not now or
 * Turn off, nor when the phone's settings refuse: those wait under Notification preferences.
 */
export function shouldOfferPush(answer: PhoneAnswer | null): boolean {
  if (!answer || answer.permission === "blocked" || answer.choice === "off") return false;
  return answer.choice === null || answer.permission === "askable";
}
