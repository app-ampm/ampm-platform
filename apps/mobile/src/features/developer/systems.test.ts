import type { PhoneApps, ProviderKeys, UpdatesBoard } from "@ampm/core";

import {
  board,
  github,
  job,
  keys,
  NEW,
  payments,
  phones,
  report,
  TODAY,
} from "./developer.test-utils";
import { standingOf, type System } from "./systems";

/* How each of the four systems stands, in a word (D-440). Synthetic data only. */

interface Over {
  readonly board?: UpdatesBoard;
  readonly phones?: PhoneApps;
  readonly keys?: ProviderKeys;
}
const word = (system: System, over: Over = {}): string =>
  standingOf(
    system,
    { board: over.board ?? board(), phones: over.phones, keys: over.keys },
    new Date(TODAY),
  ).label;

describe("standingOf", () => {
  it("counts what waits, and knows when nothing does", () => {
    expect(word("live")).toBe("1 waiting");
    const live = report({ server: NEW, portal: NEW, waiting: [], waitingCount: 0 });
    expect(word("live", { board: board({ report: live }) })).toBe("Up to date");
    expect(word("live", { board: board({ current: job() }) })).toBe("At work");
  });

  it("never calls something in order that it knows nothing of", () => {
    const silent = board({ report: null });
    const all = (["live", "phones", "github", "connections"] as const).map((system) =>
      word(system, { board: silent }),
    );
    expect(new Set(all)).toEqual(new Set(["Not known yet"]));
    expect(word("github", { board: board({ report: report({ checks: "unknown" }) }) })).toBe(
      "No answer",
    );
  });

  it("holds nothing old for the present once the server is silent", () => {
    const silent = board({ isHelperHere: false });
    for (const system of ["live", "phones", "github"] as const) {
      expect(word(system, { board: silent, phones })).toBe("Not known now");
    }
  });

  it("doesn't call the tests passed on GitHub's word of hours ago", () => {
    const old = report({ github: github({ fetchedAt: "2027-01-05T05:00:00.000Z" }) });
    expect(word("github", { board: board({ report: old }) })).toBe("No answer");
    // While something is put live the server has no time to read it.
    expect(word("github", { board: board({ report: old, current: job() }) })).toBe("Tests passed");
  });

  it("doesn't know how it stands without a version of either side", () => {
    expect(word("live", { board: board({ report: report({ portal: null }) }) })).toBe(
      "Not known yet",
    );
  });

  it("puts a part that is down before what is new", () => {
    const parts = report().parts.map((part) => ({ ...part, state: "down" as const }));
    expect(word("live", { board: board({ report: report({ parts }) }) })).toBe("Not running");
  });

  it("knows the phones by what Expo says", () => {
    expect(word("phones", { phones })).toBe("Update waiting");
    expect(word("phones", { phones: { state: "no_key" } })).toBe("Needs a key");
    expect(word("phones", { phones: { ...phones, apps: phones.apps.slice(1) } })).toBe(
      "No app yet",
    );
  });

  it("counts the keys that are missing", () => {
    expect(word("connections", { keys: keys() })).toBe("2 not set");
    expect(word("connections", { keys: keys({ sets: [payments] }) })).toBe("All set");
    const closed = keys({ sets: [{ ...payments, isReadable: false }] });
    expect(word("connections", { keys: closed })).toBe("Needs attention");
    const gone = board({ isHelperHere: false });
    expect(word("connections", { board: gone, keys: keys({ sets: [payments] }) })).toBe(
      "Needs attention",
    );
  });
});
