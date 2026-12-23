import type { BotCheck } from "./bot-check";
import type { TurnstileApi, TurnstileRenderOptions } from "./turnstile";

/* A stand-in for Turnstile, for the bot check's tests. */

export const SITE_KEY = "1x00000000000000000000AA";
export const TARGET = { container: "#bot-check", width: 360, siteKey: SITE_KEY };

/** Turnstile as the form calls it: it keeps the options it drew with and the widgets it was asked to change. */
export function fakeTurnstile(widgetId: string | null = "widget-1") {
  const drawn: TurnstileRenderOptions[] = [];
  const resets: string[] = [];
  const removals: string[] = [];
  const api: TurnstileApi = {
    render: (_container, options) => {
      drawn.push(options);
      return widgetId;
    },
    reset: (id) => {
      resets.push(id);
    },
    remove: (id) => {
      removals.push(id);
    },
  };
  /** The options of the one widget drawn. */
  const options = (): TurnstileRenderOptions => {
    const [only] = drawn;
    if (!only || drawn.length !== 1) throw new Error(`expected one widget, drew ${drawn.length}`);
    return only;
  };
  return { api, drawn, resets, removals, options };
}

/** Collects every state the bot check reports. */
export function reports() {
  const seen: BotCheck[] = [];
  return { seen, report: (check: BotCheck) => seen.push(check) };
}
