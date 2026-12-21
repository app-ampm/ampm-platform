import { loadTurnstile, type TurnstileApi } from "./turnstile";

/*
 * The site's bot check (the enquiry form, PUB-06; the hotel form's code request, D-189 §3) as a form sees it: where the check stands, and the Turnstile
 * widget behind it. Framework-free, so its rules are tested without a browser; `useBotCheck` ties it
 * to the form's lifetime.
 */

/**
 * Where the bot check stands. Only `passed` carries a token, and Send works only then: a token is good
 * for one request and for 300 seconds. `failed` is a script that did not load or a check Turnstile
 * could not complete; `unsupported` is a browser Turnstile cannot run in.
 */
export type BotCheck =
  | { readonly status: "checking" }
  | { readonly status: "passed"; readonly token: string }
  | { readonly status: "failed" }
  | { readonly status: "unsupported" };

export type BotCheckStatus = BotCheck["status"];

/** The check before its first token, and after every token it drops. */
export const CHECKING: BotCheck = { status: "checking" };

/** Turnstile's looks the site uses, one for each kind of ground. */
export type BotCheckTheme = "light" | "dark";

/** Where the widget goes and what it checks. */
export interface BotCheckTarget {
  /** The widget's container: an element, or a selector. */
  readonly container: HTMLElement | string;
  /** The container's width in CSS pixels, which picks the widget's size. */
  readonly width: number;
  readonly siteKey: string;
  /** The action the API checks the token for (the hotel form's `hf_code`); none by default. */
  readonly action?: string | undefined;
  /** Dark on night (the default), light on a paper card. */
  readonly theme?: BotCheckTheme | undefined;
}

/** One rendered widget. */
export interface BotCheckWidget {
  /** Starts a fresh check, dropping the widget's token. */
  readonly reset: () => void;
  readonly remove: () => void;
}

/** Turnstile's flexible size fills its container but needs 300px; a narrower one gets the compact widget. */
const FLEXIBLE_MIN_WIDTH = 300;

/**
 * Draws the widget and reports every change of its token: Managed mode as the site key sets it, in the
 * theme of the ground it stands on. An expired token, an interactive challenge
 * that timed out and an error each drop the token at once, and Turnstile's own recovery runs the
 * check again (`refresh-expired`, `refresh-timeout` and `retry` keep their `auto` defaults; after an
 * error it tries again every 8 seconds). A reset from the error callback would spin instead on an
 * error that never clears, such as a hostname the widget does not list. Throws when Turnstile draws
 * nothing (it answers with no widget id rather than an error), so that counts as a failed check.
 *
 *   const widget = renderBotCheck(turnstile, { container, width: 360, siteKey, action: "hf_code" }, setCheck);
 */
export function renderBotCheck(
  turnstile: TurnstileApi,
  target: BotCheckTarget,
  report: (check: BotCheck) => void,
): BotCheckWidget {
  // Drawn into afresh: whatever a failed attempt left in the container would make Turnstile refuse it.
  if (typeof target.container !== "string") target.container.replaceChildren();
  const widgetId = turnstile.render(target.container, {
    sitekey: target.siteKey,
    ...(target.action ? { action: target.action } : {}),
    theme: target.theme ?? "dark",
    size: target.width >= FLEXIBLE_MIN_WIDTH ? "flexible" : "compact",
    "response-field": false,
    callback: (token) => report({ status: "passed", token }),
    "expired-callback": () => report(CHECKING),
    "timeout-callback": () => report(CHECKING),
    "error-callback": () => {
      report({ status: "failed" });
      return true;
    },
    "unsupported-callback": () => report({ status: "unsupported" }),
  });
  if (!widgetId) throw new Error("Turnstile drew no widget");
  return {
    reset: () => turnstile.reset(widgetId),
    remove: () => turnstile.remove(widgetId),
  };
}

/** A widget being put on the page. */
export interface BotCheckMount {
  /** Starts a fresh check; false while there is no widget yet (its script is loading or failed). */
  readonly reset: () => boolean;
  /** Takes the widget away; nothing is reported afterwards. */
  readonly unmount: () => void;
}

/**
 * Loads Turnstile and draws the widget in `target`, reporting where the check stands. A script that
 * does not load (or takes too long), or a widget Turnstile refuses to draw, is a failed check, so the
 * form never waits on a check that cannot finish.
 *
 *   const mount = mountBotCheck({ container, width: container.clientWidth, siteKey }, setCheck);
 *   mount.unmount();
 */
export function mountBotCheck(
  target: BotCheckTarget,
  report: (check: BotCheck) => void,
): BotCheckMount {
  let widget: BotCheckWidget | null = null;
  let isMounted = true;
  const update = (check: BotCheck): void => {
    if (isMounted) report(check);
  };
  loadTurnstile()
    .then((turnstile) => {
      if (isMounted) widget = renderBotCheck(turnstile, target, update);
    })
    .catch(() => update({ status: "failed" }));
  return {
    reset: () => {
      widget?.reset();
      return widget !== null;
    },
    unmount: () => {
      isMounted = false;
      widget?.remove();
      widget = null;
    },
  };
}
