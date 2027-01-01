import { useCallback, useEffect, useRef, useState } from "react";
import { requestBotChallenge, useApiClient } from "@ampm/api-client";

import {
  CHECKING,
  mountBotCheck,
  type BotCheck,
  type BotCheckMount,
  type BotCheckTheme,
} from "./bot-check";

/** The bot check as a form uses it. */
export interface BotCheckControl {
  /** Give it to the widget container's `ref`: the widget lives exactly as long as that element. */
  readonly ref: (element: HTMLDivElement | null) => void;
  readonly check: BotCheck;
  /** The token Send carries, or null while there is none. */
  readonly token: string | null;
  /** Starts a fresh check: once a token has been sent, and on the failure notice's "Try again". */
  readonly reset: () => void;
}

/** What the widget checks besides its site key. */
export interface BotCheckOptions {
  /** The action the API checks the token for (the hotel form's `hf_code`, D-189 §3); none by default. */
  readonly action?: string | undefined;
  /** The ground the widget stands on: "dark" for the page (the default), "light" for an ivory card. */
  readonly theme?: BotCheckTheme | undefined;
}

/**
 * Cloudflare Turnstile in the element given to `ref`, and the token it holds (PUB-06); AMPM's own check
 * instead once Turnstile has failed the visitor (D-334), its puzzle from the API of the provider above.
 * The widget is drawn when the form appears and removed when the confirmation replaces it, so a form
 * brought back (a demo link followed on /contact) gets a widget, and a token, of its own.
 *
 *   const botCheck = useBotCheck(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, { action: "hf_code" });
 *   <div ref={botCheck.ref} />
 */
export function useBotCheck(
  siteKey: string,
  { action, theme }: BotCheckOptions = {},
): BotCheckControl {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [check, setCheck] = useState<BotCheck>(CHECKING);
  const api = useApiClient();
  // Counts the reloads asked for after both checks failed: there is nothing to reset then.
  const [reloads, setReloads] = useState(0);
  const mount = useRef<BotCheckMount | null>(null);

  useEffect(() => {
    if (!container) return undefined;
    const current = mountBotCheck(
      { container, width: container.clientWidth, siteKey, action, theme },
      setCheck,
      (reason) => requestBotChallenge(api, { action, reason }),
    );
    mount.current = current;
    return () => {
      current.unmount();
      mount.current = null;
      // No check, no token: whatever comes next starts from a fresh check.
      setCheck(CHECKING);
    };
  }, [container, siteKey, action, theme, reloads, api]);

  const reset = useCallback(() => {
    setCheck(CHECKING);
    if (!mount.current?.reset()) setReloads((count) => count + 1);
  }, []);

  return { ref: setContainer, check, token: check.status === "passed" ? check.token : null, reset };
}
