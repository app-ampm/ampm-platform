import type { PhoneApps } from "@ampm/core";

import {
  board,
  github,
  iphone,
  keys,
  NEW,
  OLD,
  phones,
  report,
  TODAY,
} from "./developer.test-utils";
import { isAllKnown, wasTakenOff, type Known } from "./knowledge";

/* When the Developer page may say that all is in order (D-440). Synthetic data only. */

const known = (over: Partial<Known> = {}): boolean =>
  isAllKnown({ board: board(), phones, keys: keys(), ...over }, new Date(TODAY));

describe("isAllKnown", () => {
  it("is so once the server, GitHub, Expo and the keys have answered", () => {
    expect(known()).toBe(true);
    expect(known({ phones: { state: "no_key" } })).toBe(true);
  });

  it.each([
    ["the server went silent", board({ isHelperHere: false })],
    ["there is no report", board({ report: null })],
    ["the portal's version isn't known", board({ report: report({ portal: null }) })],
    ["the newest version isn't known", board({ report: report({ latest: null }) })],
    ["GitHub hasn't said how the tests went", board({ report: report({ checks: "unknown" }) })],
    ["Docker didn't answer", board({ report: report({ parts: [] }) })],
    [
      "GitHub was read long ago",
      board({ report: report({ github: github({ fetchedAt: "2027-01-05T05:00:00.000Z" }) }) }),
    ],
  ])("isn't so when %s", (_why, silent) => {
    expect(known({ board: silent })).toBe(false);
  });

  it("isn't so while the phones or the keys aren't there, or an app has no version", () => {
    const byHand: PhoneApps = {
      ...phones,
      apps: [{ ...iphone, update: { message: "By hand", sentAt: TODAY, commit: null } }],
    };
    expect(known({ phones: undefined })).toBe(false);
    expect(known({ phones: { state: "no_answer" } })).toBe(false);
    expect(known({ phones: byHand })).toBe(false);
    expect(known({ keys: undefined })).toBe(false);
  });
});

describe("wasTakenOff", () => {
  const at = TODAY;
  const release = (version: typeof NEW) => ({ version, kind: "release" as const, at });
  const back = { version: OLD, kind: "back" as const, at };

  it("knows the newest version when somebody went back from it", () => {
    expect(wasTakenOff(report({ releases: [back, release(NEW), release(OLD)] }))).toBe(true);
  });

  it("isn't so of a newer one, nor once it was put live again", () => {
    expect(wasTakenOff(report({ releases: [back, release(OLD)] }))).toBe(false);
    expect(wasTakenOff(report({ releases: [release(NEW), back, release(NEW)] }))).toBe(false);
  });
});
