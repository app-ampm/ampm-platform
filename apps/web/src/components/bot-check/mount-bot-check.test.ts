import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  mountBotCheck,
  TURNSTILE_PATIENCE_MS,
  type BotCheck,
  type TurnstileMemory,
} from "./bot-check";
import { fakeTurnstile, reports, TARGET } from "./bot-check.test-utils";
import type { AskChallenge } from "./own-check";
import { loadTurnstile, type TurnstileApi } from "./turnstile";

vi.mock("./turnstile", () => ({ loadTurnstile: vi.fn() }));

/* Turnstile first, then AMPM's own check whichever way Turnstile fails the visitor (D-334). */

/** Lets the loader's promise settle. */
const settle = () => vi.advanceTimersByTimeAsync(0);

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

  it("does not wait for ever once the box is ticked", async () => {
    const { turnstile, seen } = await mounted();
    turnstile.options()["before-interactive-callback"]();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS * 3);
    turnstile.options()["after-interactive-callback"]();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS);
    expect(ask).toHaveBeenCalledWith("slow");
    await ownPass(seen);
  });

  it("keeps the pass a tick earned, whichever Turnstile tells first", async () => {
    const { turnstile, seen } = await mounted();
    turnstile.options()["before-interactive-callback"]();
    turnstile.options().callback("token-1");
    turnstile.options()["after-interactive-callback"]();
    await vi.advanceTimersByTimeAsync(TURNSTILE_PATIENCE_MS * 2);
    expect(ask).not.toHaveBeenCalled();
    expect(seen).toEqual([{ status: "passed", token: "token-1" }]);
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
