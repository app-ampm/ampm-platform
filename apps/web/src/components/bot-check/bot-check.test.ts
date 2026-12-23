import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CHECKING,
  mountBotCheck,
  renderBotCheck,
  TURNSTILE_PATIENCE_MS,
  type BotCheck,
  type TurnstileMemory,
  type WidgetEvents,
} from "./bot-check";
import type { AskChallenge } from "./own-check";
import { loadTurnstile, type TurnstileApi, type TurnstileRenderOptions } from "./turnstile";

vi.mock("./turnstile", () => ({ loadTurnstile: vi.fn() }));

const SITE_KEY = "1x00000000000000000000AA";
const TARGET = { container: "#bot-check", width: 360, siteKey: SITE_KEY };

/** Turnstile as the form calls it: it keeps the options it drew with and the widgets it was asked to change. */
function fakeTurnstile(widgetId: string | null = "widget-1") {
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
function reports() {
  const seen: BotCheck[] = [];
  return { seen, report: (check: BotCheck) => seen.push(check) };
}

/** Who drew a widget, hearing nothing it does not ask about. */
const events = (heard: Partial<WidgetEvents> = {}): WidgetEvents => ({
  onCheck: () => undefined,
  onInteractive: () => undefined,
  onFail: () => undefined,
  ...heard,
});

/** Lets the loader's promise settle. */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe("renderBotCheck", () => {
  it("draws the site key's Managed widget in the dark theme by default, its token out of the form", () => {
    const turnstile = fakeTurnstile();
    renderBotCheck(turnstile.api, TARGET, events());
    const options = turnstile.options();
    expect(options.sitekey).toBe(SITE_KEY);
    expect(options.theme).toBe("dark");
    expect(options["response-field"]).toBe(false);
    expect(options.size).toBe("flexible");
  });

  it("draws the light theme for a check on a paper card", () => {
    const turnstile = fakeTurnstile();
    renderBotCheck(turnstile.api, { ...TARGET, theme: "light" }, events());
    expect(turnstile.options().theme).toBe("light");
  });

  it("names no action unless the form gives one", () => {
    const turnstile = fakeTurnstile();
    renderBotCheck(turnstile.api, TARGET, events());
    expect("action" in turnstile.options()).toBe(false);
  });

  it("names the action the API checks the token for (the hotel form's hf_code, D-189 §3)", () => {
    const turnstile = fakeTurnstile();
    renderBotCheck(turnstile.api, { ...TARGET, action: "hf_code" }, events());
    expect(turnstile.options().action).toBe("hf_code");
  });

  it("draws the compact widget in a column narrower than the flexible one's 300px", () => {
    const turnstile = fakeTurnstile();
    renderBotCheck(turnstile.api, { ...TARGET, width: 288 }, events());
    expect(turnstile.options().size).toBe("compact");
  });

  it("reports the token, and drops it when it expires or an interactive challenge times out", () => {
    const turnstile = fakeTurnstile();
    const { seen, report } = reports();
    renderBotCheck(turnstile.api, TARGET, events({ onCheck: report }));
    const options = turnstile.options();
    options.callback("token-1");
    options["expired-callback"]();
    options.callback("token-2");
    options["timeout-callback"]();
    expect(seen).toEqual([
      { status: "passed", token: "token-1" },
      CHECKING,
      { status: "passed", token: "token-2" },
      CHECKING,
    ]);
    // Turnstile refreshes the check itself (refresh-expired, refresh-timeout): no reset from here.
    expect(turnstile.resets).toEqual([]);
  });

  it("tells an error, handled, with its code, and a browser Turnstile cannot run in", () => {
    const turnstile = fakeTurnstile();
    const onFail = vi.fn();
    renderBotCheck(turnstile.api, TARGET, events({ onFail }));
    expect(turnstile.options()["error-callback"]("300010")).toBe(true);
    turnstile.options()["unsupported-callback"]();
    expect(onFail.mock.calls).toEqual([["300010"], ["unsupported"]]);
    // A reset here would spin on an error that never clears.
    expect(turnstile.resets).toEqual([]);
  });

  it("says when it asks the visitor to tick a box", () => {
    const turnstile = fakeTurnstile();
    const onInteractive = vi.fn();
    renderBotCheck(turnstile.api, TARGET, events({ onInteractive }));
    turnstile.options()["before-interactive-callback"]();
    expect(onInteractive).toHaveBeenCalledOnce();
  });

  it("resets and removes its own widget", () => {
    const drawn = fakeTurnstile();
    const widget = renderBotCheck(drawn.api, TARGET, events());
    widget.reset();
    widget.remove();
    expect(drawn.resets).toEqual(["widget-1"]);
    expect(drawn.removals).toEqual(["widget-1"]);
  });

  it("throws when Turnstile draws nothing, which it signals with no widget id rather than an error", () => {
    const none = fakeTurnstile(null);
    expect(() => renderBotCheck(none.api, TARGET, events())).toThrow("Turnstile drew no widget");
  });
});

/** A puzzle any number solves nearly at once. */
const EASY = { challenge: "payload.signature", bits: 1, expiresInSeconds: 1800 };
const OWN_CHECKING: BotCheck = { status: "checking", own: true };
const OWN_PASS = {
  status: "passed",
  token: expect.stringMatching(/^ampm\.payload\.signature\.\d+$/),
  own: true,
};

describe("mountBotCheck", () => {
  let memory: TurnstileMemory;
  const ask = vi.fn<AskChallenge>();

  beforeEach(() => {
    vi.useFakeTimers();
    memory = { hasFailed: false };
    ask.mockReset().mockResolvedValue(EASY);
    vi.mocked(loadTurnstile).mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** A form with its check, Turnstile loaded unless told otherwise. */
  async function mounted(target: Parameters<typeof mountBotCheck>[0] = TARGET) {
    const turnstile = fakeTurnstile();
    if (!vi.mocked(loadTurnstile).getMockImplementation())
      vi.mocked(loadTurnstile).mockResolvedValue(turnstile.api);
    const { seen, report } = reports();
    const mount = mountBotCheck(target, report, ask, memory);
    await settle();
    return { turnstile, seen, mount };
  }
  /** Waits for AMPM's own check: its hashing runs outside the fake clock. */
  const ownPass = (seen: BotCheck[]) =>
    vi.waitFor(() => expect(seen.at(-1)).toEqual(OWN_PASS), { timeout: 5000 });

  it("draws the widget once Turnstile has loaded, and resets it only then", async () => {
    const turnstile = fakeTurnstile();
    vi.mocked(loadTurnstile).mockResolvedValue(turnstile.api);
    const { seen, report } = reports();
    const mount = mountBotCheck(TARGET, report, ask, memory);
    expect(mount.reset()).toBe(false);
    await settle();
    turnstile.options().callback("token-1");
    expect(seen).toEqual([{ status: "passed", token: "token-1" }]);
    expect(mount.reset()).toBe(true);
    expect(turnstile.resets).toEqual(["widget-1"]);
    expect(ask).not.toHaveBeenCalled();
  });

  it("draws the widget with the form's action", async () => {
    const { turnstile } = await mounted({ ...TARGET, action: "hf_code" });
    expect(turnstile.options().action).toBe("hf_code");
  });

  it("runs AMPM's own check in Turnstile's place when Turnstile takes a visitor for a robot", async () => {
    const { turnstile, seen } = await mounted();
    turnstile.options()["error-callback"]("300010");
    expect(turnstile.removals).toEqual(["widget-1"]);
    expect(ask).toHaveBeenCalledWith("300010");
    await ownPass(seen);
    expect(seen).toEqual([OWN_CHECKING, OWN_PASS]);
  });

  it("runs it in a browser Turnstile cannot run in, and when its script does not load", async () => {
    const first = await mounted();
    first.turnstile.options()["unsupported-callback"]();
    await ownPass(first.seen);
    memory.hasFailed = false;
    vi.mocked(loadTurnstile).mockRejectedValue(new Error("Turnstile's script did not load"));
    const second = await mounted();
    await ownPass(second.seen);
    expect(ask.mock.calls).toEqual([["unsupported"], ["script"]]);
  });

  it("runs it when Turnstile draws nothing", async () => {
    vi.mocked(loadTurnstile).mockResolvedValue(fakeTurnstile(null).api);
    const { seen } = await mounted();
    await ownPass(seen);
    expect(ask).toHaveBeenCalledWith("script");
  });

  it("keeps its own check when Turnstile fails while it is being drawn", async () => {
    const turnstile = fakeTurnstile();
    vi.mocked(loadTurnstile).mockResolvedValue({
      ...turnstile.api,
      render: (container, options) => {
        options["unsupported-callback"]();
        return turnstile.api.render(container, options);
      },
    });
    const { seen, mount } = await mounted();
    await ownPass(seen);
    expect(turnstile.removals).toEqual(["widget-1"]);
    turnstile.options()["error-callback"]("300010");
    expect(mount.reset()).toBe(true);
    expect(turnstile.resets).toEqual([]);
    await ownPass(seen);
    expect(ask.mock.calls).toEqual([["unsupported"], ["next_send"]]);
  });

  it("does not wait for a Turnstile that never answers", async () => {
    const { turnstile, seen } = await mounted();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS - 1);
    expect(ask).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(ask).toHaveBeenCalledWith("slow");
    expect(turnstile.removals).toEqual(["widget-1"]);
    await ownPass(seen);
  });

  it("does not draw a widget over its own check when the script arrives late", async () => {
    const turnstile = fakeTurnstile();
    let arrive: (api: TurnstileApi) => void = () => undefined;
    vi.mocked(loadTurnstile).mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    const { seen } = await mounted();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS);
    await ownPass(seen);
    arrive(turnstile.api);
    await settle();
    expect(turnstile.drawn).toEqual([]);
    expect(seen.at(-1)).toEqual(OWN_PASS);
  });

  it("gives a visitor all the time they need to tick Turnstile's box", async () => {
    const { turnstile } = await mounted();
    turnstile.options()["before-interactive-callback"]();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS * 10);
    expect(ask).not.toHaveBeenCalled();
  });

  it("waits again after a pass was spent, and not while one is held", async () => {
    const { turnstile, mount } = await mounted();
    turnstile.options().callback("token-1");
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS * 2);
    expect(ask).not.toHaveBeenCalled();
    mount.reset();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS);
    expect(ask).toHaveBeenCalledWith("slow");
  });

  it("starts with its own check on the page's next form, and for the next send", async () => {
    memory.hasFailed = true;
    const { seen, mount } = await mounted();
    expect(loadTurnstile).not.toHaveBeenCalled();
    await ownPass(seen);
    expect(mount.reset()).toBe(true);
    expect(seen.at(-1)).toEqual(OWN_CHECKING);
    await ownPass(seen);
    expect(ask.mock.calls).toEqual([["failed_before"], ["next_send"]]);
  });

  it("fails when neither works, and starts over from Turnstile", async () => {
    ask.mockRejectedValue(new Error("no connection"));
    const { turnstile, seen, mount } = await mounted();
    turnstile.options()["unsupported-callback"]();
    // A browser Turnstile cannot run in still gets its "Try again": AMPM's own check can run there.
    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ status: "failed" }));
    // Nothing to reset: "Try the check again" draws afresh.
    expect(mount.reset()).toBe(false);
    expect(memory.hasFailed).toBe(false);
  });

  it("takes the check away on unmount and reports nothing afterwards", async () => {
    const { turnstile, seen, mount } = await mounted();
    const options = turnstile.options();
    mount.unmount();
    options.callback("token-late");
    options["error-callback"]("300010");
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS);
    expect(turnstile.removals).toEqual(["widget-1"]);
    expect(seen).toEqual([]);
    expect(ask).not.toHaveBeenCalled();
    expect(mount.reset()).toBe(false);
  });

  it("draws nothing when it is unmounted before Turnstile loads", async () => {
    const turnstile = fakeTurnstile();
    vi.mocked(loadTurnstile).mockResolvedValue(turnstile.api);
    const { seen, report } = reports();
    mountBotCheck(TARGET, report, ask, memory).unmount();
    await settle();
    expect(turnstile.drawn).toEqual([]);
    expect(seen).toEqual([]);
  });
});
