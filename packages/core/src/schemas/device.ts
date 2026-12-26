import { z } from "zod";

/**
 * The header the apps send their device id in (D-232). The id is random, made once by the app and kept
 * on the device (browser storage, the phone's secure store); it identifies nothing but "the same app
 * install as before", so a sign-in from an id the account has not used is a new device.
 */
export const DEVICE_ID_HEADER = "x-ampm-device";

/**
 * On what the phone app asks by itself while nobody is using it (D-415): AMPM answers it as ever, and doesn't count it as
 * use, so that a tablet left open is signed out in its time.
 */
export const UNATTENDED_HEADER = "x-ampm-unattended";

/** A device id: 22 to 64 URL-safe characters (the apps send 32 random bytes, base64url). */
export const deviceId = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/);

const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/iPad/, "iPad"],
  [/iPhone|iPod/, "iPhone"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

function firstMatch(text: string, table: readonly (readonly [RegExp, string])[]): string | null {
  return table.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/**
 * The device as a notice names it, from the request's User-Agent: a browser and a system, or the AMPM
 * app on a phone (React Native sends `CFNetwork`/`Darwin` on iOS and `okhttp` on Android).
 *
 * @example
 * describeUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) … Chrome/131.0 Safari/537.36");
 * // "Chrome on macOS"
 * describeUserAgent("okhttp/4.12.0"); // "the AMPM app on Android"
 */
export function describeUserAgent(userAgent: string | null | undefined): string {
  const text = userAgent ?? "";
  if (/CFNetwork|Darwin\//.test(text) && !/Mozilla/.test(text))
    return "the AMPM app on iPhone or iPad";
  if (/^okhttp\//.test(text)) return "the AMPM app on Android";
  const browser = firstMatch(text, BROWSERS);
  const system = firstMatch(text, SYSTEMS);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? "an unrecognised browser or app";
}
