import { startOwnCheck, type AskChallenge, type RunningCheck } from "./own-check";
import { loadTurnstile, type TurnstileApi } from "./turnstile";

/*
 * The site's bot check (the enquiry form, PUB-06; the hotel form's code request, D-189 §3) as a form sees
 * it: where the check stands, and what runs it, the Turnstile widget or, once that has failed the visitor,
 * AMPM's own check (D-334). Framework-free, so its rules are tested without a browser; `useBotCheck` ties
 * it to the form's lifetime.
 */

/**
 * Where the bot check stands. Only `passed` carries a token, and Send works only then: a token is good
 * for one request and for a while. `own` says AMPM's own check runs or passed, with no widget on the page
 * to show it. `failed` is both checks failing; `unsupported` is a browser neither can run in.
 */
export type BotCheck =
  | { readonly status: "checking"; readonly own?: true }
  | { readonly status: "passed"; readonly token: string; readonly own?: true }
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
  /** Dark on the page (the default), light on an ivory card. */
  readonly theme?: BotCheckTheme | undefined;
}

/** Turnstile's flexible size fills its container but needs 300px; a narrower one gets the compact widget. */
const FLEXIBLE_MIN_WIDTH = 300;

/** What a widget tells whoever drew it. */
export interface WidgetEvents {
  /** Its token changed: passed with one, or checking again. */
  readonly onCheck: (check: BotCheck) => void;
  /** It asks the visitor to tick a box. */
  readonly onInteractive: () => void;
  /** The visitor ticked it; Turnstile decides now. */
  readonly onAnswered: () => void;
  /** It cannot pass this visitor, with a code for the log. */
  readonly onFail: (reason: string) => void;
}

/**
 * Draws the widget and reports every change of its token: Managed mode as the site key sets it, in the
 * theme of the ground it stands on. An expired token and an interactive challenge that timed out each
 * drop the token at once, and Turnstile runs the check again itself (`refresh-expired` and
 * `refresh-timeout` keep their `auto` defaults). An error is told once and not waited out: Turnstile's
 * retries can go round for ever for a visitor it takes for a robot. Throws when Turnstile draws nothing
 * (it answers with no widget id rather than an error), so that counts as a failed check.
 *
 *   const widget = renderBotCheck(turnstile, { container, width: 360, siteKey, action: "hf_code" }, events);
 */
export function renderBotCheck(
  turnstile: TurnstileApi,
  target: BotCheckTarget,
  { onCheck, onInteractive, onAnswered, onFail }: WidgetEvents,
): RunningCheck {
  // Drawn into afresh: whatever a failed attempt left in the container would make Turnstile refuse it.
  if (typeof target.container !== "string") target.container.replaceChildren();
  const widgetId = turnstile.render(target.container, {
    sitekey: target.siteKey,
    ...(target.action ? { action: target.action } : {}),
    theme: target.theme ?? "dark",
    size: target.width >= FLEXIBLE_MIN_WIDTH ? "flexible" : "compact",
    "response-field": false,
    callback: (token) => onCheck({ status: "passed", token }),
    "expired-callback": () => onCheck(CHECKING),
    "timeout-callback": () => onCheck(CHECKING),
    "error-callback": (code) => {
      onFail(String(code));
      return true;
    },
    "unsupported-callback": () => onFail("unsupported"),
    "before-interactive-callback": onInteractive,
    "after-interactive-callback": onAnswered,
  });
  if (!widgetId) throw new Error("Turnstile drew no widget");
  return {
    reset: () => turnstile.reset(widgetId),
    remove: () => turnstile.remove(widgetId),
  };
}

/** How long Turnstile may go without a pass, or a box to tick, before AMPM's own check takes over. */
export const TURNSTILE_PATIENCE_MS = 10_000;

/** Whether Turnstile failed this visitor, so the page's next form does not wait for it to fail again. */
export interface TurnstileMemory {
  hasFailed: boolean;
}

const VISIT: TurnstileMemory = { hasFailed: false };

/** A check being put on the page. */
export interface BotCheckMount {
  /** Starts a fresh check; false while there is none to start (loading, or both have failed). */
  readonly reset: () => boolean;
  /** Takes the check away; nothing is reported afterwards. */
  readonly unmount: () => void;
}

/** The check on one form: Turnstile first, then AMPM's own. */
class FormBotCheck implements BotCheckMount {
  private running: RunningCheck | null = null;
  private isMounted = true;
  private isOwn = false;
  private hasPassed = false;
  private patience: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly target: BotCheckTarget,
    private readonly report: (check: BotCheck) => void,
    private readonly ask: AskChallenge,
    private readonly memory: TurnstileMemory,
  ) {
    if (memory.hasFailed) this.runOwn("failed_before");
    else this.runTurnstile();
  }

  reset(): boolean {
    if (this.running === null) return false;
    this.running.reset();
    this.hasPassed = false;
    if (!this.isOwn) this.waitForTurnstile();
    return true;
  }

  unmount(): void {
    this.isMounted = false;
    clearTimeout(this.patience);
    this.running?.remove();
    this.running = null;
  }

  private runTurnstile(): void {
    this.waitForTurnstile();
    loadTurnstile()
      .then((turnstile) => {
        // Not when the form has gone, or the wait for the script was over and AMPM's own check runs.
        if (this.isMounted && !this.isOwn) this.keepWidget(this.drawWidget(turnstile));
      })
      .catch(() => {
        if (!this.isOwn) this.runOwn("script");
      });
  }

  private drawWidget(turnstile: TurnstileApi): RunningCheck {
    return renderBotCheck(turnstile, this.target, {
      onCheck: (check) => this.onTurnstile(check),
      onInteractive: () => clearTimeout(this.patience),
      onAnswered: () => {
        // Told in either order: a pass already held is not waited for again.
        if (!this.hasPassed) this.waitForTurnstile();
      },
      onFail: (reason) => {
        if (!this.isOwn) this.runOwn(reason);
      },
    });
  }

  /** Keeps the widget, unless it failed the visitor while it was being drawn. */
  private keepWidget(widget: RunningCheck): void {
    if (this.isOwn) widget.remove();
    else this.running = widget;
  }

  private onTurnstile(check: BotCheck): void {
    if (!this.isMounted || this.isOwn) return;
    clearTimeout(this.patience);
    this.hasPassed = check.status === "passed";
    if (!this.hasPassed) this.waitForTurnstile();
    this.report(check);
  }

  private waitForTurnstile(): void {
    clearTimeout(this.patience);
    if (!this.isMounted || this.isOwn) return;
    this.patience = setTimeout(() => this.runOwn("slow"), TURNSTILE_PATIENCE_MS);
  }

  /** Takes Turnstile off the page and runs AMPM's own check. */
  private runOwn(reason: string): void {
    if (!this.isMounted) return;
    clearTimeout(this.patience);
    this.running?.remove();
    this.memory.hasFailed = true;
    this.isOwn = true;
    this.running = startOwnCheck(this.ask, reason, {
      onChecking: () => this.report({ status: "checking", own: true }),
      onPass: (token) => this.report({ status: "passed", token, own: true }),
      onFail: (canRun) => {
        // Neither worked: "Try the check again" starts over, from Turnstile.
        this.running = null;
        this.memory.hasFailed = false;
        this.report({ status: canRun ? "failed" : "unsupported" });
      },
    });
  }
}

/**
 * Runs the bot check for `target`, reporting where it stands. Turnstile goes first; when it fails the
 * visitor, does not load, or gives neither a pass nor a box to tick within {@link TURNSTILE_PATIENCE_MS},
 * AMPM's own check takes its place (D-334), so nobody is held at a form by a check that cannot finish.
 *
 *   const mount = mountBotCheck({ container, width: container.clientWidth, siteKey }, setCheck, ask);
 *   mount.unmount();
 */
export function mountBotCheck(
  target: BotCheckTarget,
  report: (check: BotCheck) => void,
  ask: AskChallenge,
  memory: TurnstileMemory = VISIT,
): BotCheckMount {
  return new FormBotCheck(target, report, ask, memory);
}
