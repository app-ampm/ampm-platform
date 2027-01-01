import { describe, expect, it, vi } from "vitest";

import { CHECKING, renderBotCheck, type WidgetEvents } from "./bot-check";
import { fakeTurnstile, reports, SITE_KEY, TARGET } from "./bot-check.test-utils";

/** Who drew a widget, hearing nothing it does not ask about. */
const events = (heard: Partial<WidgetEvents> = {}): WidgetEvents => ({
  onCheck: () => undefined,
  onInteractive: () => undefined,
  onAnswered: () => undefined,
  onFail: () => undefined,
  ...heard,
});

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

  it("draws the light theme for a check on an ivory card", () => {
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
