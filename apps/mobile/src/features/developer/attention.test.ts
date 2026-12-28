import type { PhoneApps, ServerPart, ServerReport, UpdatesBoard } from "@ampm/core";

import { attentionItems } from "./attention";
import { board, github, job, keys, NEW, OLD, phones, report, TODAY } from "./developer.test-utils";

/* What the Super Admin is told needs them (D-440). Synthetic data only. */

const NOW = new Date(TODAY);
const ALL_KEYS = keys({ sets: keys().sets.filter(({ source }) => source === "portal") });
const LIVE = { server: NEW, portal: NEW, waiting: [], waitingCount: 0 };
const NO_PHONES: PhoneApps = {
  ...phones,
  apps: phones.apps.filter(({ platform }) => platform === "android"),
};

const TAKEN_OFF = [
  { version: OLD, kind: "back" as const, at: "2027-01-05T09:00:00.000Z" },
  { version: NEW, kind: "release" as const, at: "2027-01-05T08:00:00.000Z" },
  { version: OLD, kind: "release" as const, at: "2027-01-04T08:00:00.000Z" },
];

const items = (over: Partial<ServerReport>, whole: Partial<UpdatesBoard> = {}) =>
  attentionItems(
    { board: board({ report: report(over), ...whole }), phones: NO_PHONES, keys: ALL_KEYS },
    NOW,
  );
const without = (gone: ServerPart["part"]) =>
  report().parts.map((part) => (part.part === gone ? { ...part, state: "down" as const } : part));
const keysOf = (found: ReturnType<typeof items>) => found.map(({ key }) => key);

describe("attentionItems", () => {
  it("is empty when the newest version is live and all else answers", () => {
    expect(items(LIVE)).toEqual([]);
  });

  it("has new work to put live, by name, once its tests passed", () => {
    expect(items({})).toEqual([
      expect.objectContaining({
        key: "waiting",
        title: "1 new change is ready to put live",
        detail: `The newest is “${NEW.subject}”. All tests passed.`,
        to: "live",
      }),
    ]);
  });

  it.each([
    [{ checks: "running" }, /still running/],
    [{ checks: "unknown" }, /hasn’t said/],
    [{ weddingLive: "AMPM-2027-0007" }, /^AMPM-2027-0007/],
    [{ releases: TAKEN_OFF }, /^You went back from “The calendar opens on today”/],
  ] as const)("knows new work that only has to wait, and doesn't count it: %j", (over, detail) => {
    const [item, ...others] = items(over);
    expect(others).toEqual([]);
    expect(item).toMatchObject({ key: "waiting", isPassing: true });
    expect(item?.detail).toMatch(detail);
  });

  it("sends to GitHub when the tests failed, and doesn't offer that version", () => {
    const [item, ...others] = items({ checks: "failed" });
    expect(others).toEqual([]);
    expect(item).toMatchObject({ key: "tests", to: "github" });
  });

  it("puts what is broken before what is new, which waits for the disk", () => {
    const failed = job({ status: "failed", finishedAt: "2027-01-05T09:00:00.000Z" });
    const found = items({ parts: without("worker"), freeDiskGb: 3 }, { history: [failed] });
    expect(keysOf(found)).toEqual(["down", "failed-job", "disk", "waiting"]);
    expect(found[0]?.title).toBe("Not running: Background work");
    expect(found[3]).toMatchObject({ title: "1 new change can’t go live yet", isPassing: true });
  });

  it("sends back to the version before only for what going back would mend", () => {
    expect(items({ ...LIVE, parts: without("server") })[0]?.detail).toMatch(/go back to/);
    expect(items({ ...LIVE, parts: without("website") })[0]?.detail).not.toMatch(/go back/);
  });

  it("doesn't offer what is being put live already, nor speak of the try that failed before it", () => {
    const failed = job({ status: "failed", finishedAt: "2027-01-05T09:00:00.000Z" });
    expect(items({}, { current: job(), history: [failed] })).toEqual([]);
    const [item] = items({}, { current: job({ kind: "app_update" }) });
    expect(item).toMatchObject({ key: "waiting", isPassing: true });
  });

  it("forgets a job that failed more than a day ago, or was done again since", () => {
    const old = job({ status: "failed", finishedAt: "2027-01-03T09:00:00.000Z" });
    expect(items(LIVE, { history: [old] })).toEqual([]);
    const failed = job({ status: "failed", finishedAt: "2027-01-05T09:00:00.000Z" });
    const done = job({ status: "done", finishedAt: "2027-01-05T09:30:00.000Z" });
    expect(items(LIVE, { history: [done, failed] })).toEqual([]);
  });

  it("says once that an update stopped before the portal", () => {
    const failed = job({ status: "failed", finishedAt: "2027-01-05T09:00:00.000Z" });
    const found = items({ server: NEW, portal: OLD }, { history: [failed] });
    expect(keysOf(found)).toEqual(["half"]);
  });

  it("says which side runs a version nobody knows", () => {
    const found = items({ ...LIVE, portal: null });
    expect(found[0]?.title).toBe("It isn’t known which version runs on the portal");
  });

  it("says that GitHub is silent, though what it said last was good", () => {
    const old = github({ fetchedAt: "2027-01-05T05:00:00.000Z" });
    const [item, ...others] = items({ ...LIVE, github: old });
    expect(others).toEqual([]);
    expect(item).toMatchObject({ key: "github", isPassing: true });
  });

  it("tells a server that was never set up from one that went silent", () => {
    const never = items(LIVE, { isHelperHere: false, helperSeenAt: null });
    expect(never[0]?.title).toBe("The server isn’t set up for this page yet");
    // What it said last is how things were: nothing more is made of it.
    const silent = items({ parts: without("server") }, { isHelperHere: false });
    expect(silent.map(({ title }) => title)).toEqual(["The server has stopped listening"]);
  });

  it("has the phones that lack what is live", () => {
    const untold = { board: board({ report: null }), phones, keys: ALL_KEYS };
    expect(attentionItems(untold, NOW)).toEqual([]);
    const [known] = attentionItems(
      { board: board({ report: report(LIVE) }), phones, keys: ALL_KEYS },
      NOW,
    );
    expect(known).toMatchObject({ title: "2 changes wait for the iPhone app", to: "phones" });
  });

  it("asks for a token or a key that is missing, and says which", () => {
    const live = board({ report: report(LIVE) });
    const found = attentionItems({ board: live, phones: { state: "no_key" }, keys: keys() }, NOW);
    expect(found.map(({ to }) => to)).toEqual(["keys", "keys"]);
    expect(found[0]?.title).toBe("Expo’s token is missing");
    expect(found[1]?.title).toMatch(/^No keys yet: .+ and .+/);
  });

  it("says that Expo is silent, which passes", () => {
    const live = board({ report: report(LIVE) });
    const silent = { board: live, phones: { state: "no_answer" }, keys: ALL_KEYS } as const;
    expect(attentionItems(silent, NOW)).toEqual([
      expect.objectContaining({ key: "expo", isPassing: true }),
    ]);
  });

  it("claims nothing of what it hasn't read yet", () => {
    const live = board({ report: report(LIVE) });
    expect(attentionItems({ board: live, phones: undefined, keys: undefined }, NOW)).toEqual([]);
  });
});
