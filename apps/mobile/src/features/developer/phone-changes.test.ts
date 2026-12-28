import type { PhoneApp } from "@ampm/core";

import { android, github, iphone, NOW, OLD, report, version } from "./developer.test-utils";
import { isPhoneBehind, lackingWords, phoneChanges } from "./phone-changes";

/* What a phone lacks of the version that is live (D-440). Synthetic data only. */

const at = (letter: string): PhoneApp => ({
  ...iphone,
  update: { message: "An update", sentAt: "2027-01-05T09:00:00.000Z", commit: letter.repeat(40) },
});

describe("phoneChanges", () => {
  it("counts from the last update to the live version, and only what reaches the phones", () => {
    const lacks = phoneChanges(iphone, report());
    expect(lacks?.changes.map(({ subject }) => subject)).toEqual([OLD.subject]);
    expect(lacks).toMatchObject({ hasMore: false, forNewApp: [] });
    expect(isPhoneBehind(iphone, report())).toBe(true);
  });

  it("leaves out what is on main and not live yet", () => {
    const lacks = phoneChanges(at("a"), report());
    expect(lacks?.changes).toEqual([]);
    expect(isPhoneBehind(at("a"), report())).toBe(false);
  });

  it("isn't behind when all it lacks is the server's own", () => {
    const changes = github().changes.filter(({ commit }) => !commit.startsWith("d"));
    const main = [
      ...changes.slice(0, 1),
      { ...OLD, phones: "nothing" as const },
      ...changes.slice(2),
    ];
    const known = report({ github: github({ changes: main }) });
    expect(isPhoneBehind(at("e"), known)).toBe(false);
  });

  it("names what may need a new app, but not what an update that went through brought along", () => {
    const newApp = (letter: string) => {
      const changes = github().changes.map((change) =>
        change.commit.startsWith(letter) ? { ...change, phones: "new_app" as const } : change,
      );
      return phoneChanges(iphone, report({ github: github({ changes }) }));
    };
    expect(newApp("a")?.forNewApp.map(({ subject }) => subject)).toEqual([OLD.subject]);
    expect(newApp("d")?.forNewApp).toEqual([]);
  });

  it("says there are more when the phone's version is older than those that are known", () => {
    const lacks = phoneChanges(at("0"), report());
    expect(lacks?.hasMore).toBe(true);
    expect(lacks && lackingWords(lacks)).toBe("More than 3 changes");
  });

  it("can't tell without an app, a version of both sides, or the changes between them", () => {
    const byHand = { ...iphone, update: { message: "By hand", sentAt: NOW, commit: null } };
    for (const [app, known] of [
      [android, report()],
      [byHand, report()],
      [iphone, null],
      [iphone, report({ server: null })],
      [iphone, report({ server: version("f", "Unknown") })],
      [iphone, report({ github: null })],
    ] as const) {
      expect(phoneChanges(app, known)).toBeNull();
      expect(isPhoneBehind(app, known)).toBeNull();
    }
    // The very same version needs no changes to be told.
    expect(isPhoneBehind(at("a"), report({ github: null }))).toBe(false);
  });
});
