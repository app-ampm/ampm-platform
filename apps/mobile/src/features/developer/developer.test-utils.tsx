import type {
  Failures,
  GitHubReport,
  GitHubTest,
  PhoneApp,
  PhoneApps,
  ProviderKeySetView,
  ProviderKeys,
  ServerReport,
  UpdateJob,
  UpdatesBoard,
  VersionInfo,
} from "@ampm/core";

import { failure, ok, renderWithApi, type FetchFn } from "../../test/api";
import { setToday } from "../../test/clock";
import { DeveloperScreen } from "./developer-screen";

/* What the Developer page's tests show it: synthetic versions, phones and keys. */

export const NOW = "2027-01-05T09:00:00.000Z";

export const version = (letter: string, subject: string): VersionInfo => ({
  commit: letter.repeat(40),
  subject,
  committedAt: "2027-01-04T09:00:00.000Z",
  pull: 401,
});

export const OLD = version("a", "Show a map");
export const NEW = version("b", "The calendar opens on today");

export const FIRST = version("9", "Begin");

export const test = (name: string, state: GitHubTest["state"] = "passed"): GitHubTest => ({
  ...{ name, state, seconds: state === "running" ? null : 107 },
  url: `https://github.com/app-ampm/ampm-platform/actions/runs/1/job/${name.length}`,
});

/** Main's changes, the newest first: one that is not live, the live one, and what the phones were made from. */
export const github = (over: Partial<GitHubReport> = {}): GitHubReport => ({
  ...{ repository: "app-ampm/ampm-platform", branch: "main", fetchedAt: NOW },
  tests: [test("lint"), test("api-e2e")],
  changes: [
    { ...NEW, phones: "update" },
    { ...OLD, phones: "update" },
    { ...version("e", "Only the server"), phones: "nothing" },
    { ...version("d", "Every form keeps its button"), phones: "update" },
    { ...version("c", "The app that was made"), phones: "update" },
    { ...FIRST, phones: "nothing" },
  ],
  pulls: [{ number: 229, title: "Notes on the store builds", openedAt: NOW }],
  ...over,
});

export const report = (over: Partial<ServerReport> = {}): ServerReport => ({
  ...{ server: OLD, portal: OLD, previous: FIRST, latest: NEW },
  ...{ checks: "passed", waiting: [NEW], waitingCount: 1, weddingLive: null, freeDiskGb: 40 },
  parts: [
    { part: "server", version: OLD, state: "running", since: NOW },
    { part: "worker", version: OLD, state: "running", since: NOW },
    { part: "website", version: OLD, state: "running", since: NOW },
    { part: "portal", version: OLD, state: "running", since: NOW },
  ],
  releases: [
    { version: OLD, kind: "release", at: NOW },
    { version: FIRST, kind: "release", at: "2027-01-03T09:00:00.000Z" },
  ],
  ...{ databaseChanges: { coming: 0, sincePrevious: 1 }, github: github() },
  ...over,
});

export const job = (over: Partial<UpdateJob> = {}): UpdateJob => ({
  ...{ id: "0192f3a0-7d3e-7b1a-9c2f-0000000000b1", kind: "release", status: "running" },
  ...{ step: "updating_server", commit: NEW.commit, message: null, platform: null },
  ...{ problem: null, log: null, requestedBy: "Asha Rao" },
  ...{ requestedAt: NOW, startedAt: NOW, finishedAt: null },
  ...over,
});

export const board = (over: Partial<UpdatesBoard> = {}): UpdatesBoard => ({
  ...{ helperSeenAt: NOW, isHelperHere: true, report: report(), reportedAt: NOW },
  ...{ current: null, history: [], asksForCode: false },
  ...over,
});

export const iphone: PhoneApp = {
  ...{ platform: "ios", making: "no" },
  build: { version: "1.0.0", number: "8", madeAt: NOW, commit: "c".repeat(40) },
  update: { message: "Every form keeps its button", sentAt: NOW, commit: "d".repeat(40) },
};
export const android: PhoneApp = { platform: "android", build: null, making: "no", update: null };

export const phones: Extract<PhoneApps, { state: "known" }> = {
  ...{ state: "known", project: "@ampm-test/ampm", channel: "preview" },
  apps: [iphone, android],
  made: [
    {
      ...{ id: "build-8", platform: "ios", version: "1.0.0", number: "8", outcome: "made" },
      ...{ madeAt: NOW, commit: "c".repeat(40) },
      url: "https://expo.dev/accounts/ampm-test/projects/ampm/builds/build-8",
    },
  ],
  sent: [
    {
      ...{ id: "group-1", platforms: ["ios", "android"], message: "Every form keeps its button" },
      ...{ sentAt: NOW, commit: "d".repeat(40) },
    },
  ],
};

const NOT_SET = { source: "none", isReadable: true, savedAt: null, savedBy: null } as const;
const part = (name: string, isSecret: boolean, shown: string | null = null) => ({
  ...{ name, isSecret, shown },
});

export const payments: ProviderKeySetView = {
  ...{ set: "payments", source: "portal", isReadable: true, savedAt: NOW, savedBy: "Asha Rao" },
  parts: [
    part("keyId", false, "rzp_test_synthetic"),
    part("keySecret", true, "…4f2a"),
    part("webhookSecret", true, "…9c1d"),
  ],
};
export const whatsapp: ProviderKeySetView = {
  ...{ set: "whatsapp", ...NOT_SET },
  parts: [
    part("accessToken", true),
    part("phoneNumberId", false),
    part("appSecret", true),
    part("verifyToken", true),
  ],
};
/** WhatsApp in use, with or without what Meta's delivery reports take. */
export const whatsappInUse = (hasReports: boolean): ProviderKeySetView => ({
  ...{ set: "whatsapp", source: "portal", isReadable: true, savedAt: NOW, savedBy: "Asha Rao" },
  parts: [
    part("accessToken", true, "…9f3c"),
    part("phoneNumberId", false, "100000000000001"),
    part("appSecret", true, hasReports ? "…77ab" : null),
    part("verifyToken", true, hasReports ? "…word" : null),
  ],
});
export const sms: ProviderKeySetView = {
  ...{ set: "sms", ...NOT_SET },
  parts: [
    part("provider", false),
    part("apiKey", true),
    part("senderId", false),
    part("signInTemplate", false),
    part("hotelFormTemplate", false),
    part("entityId", false),
    part("showsCodes", false),
  ],
};

export const keys = (over: Partial<ProviderKeys> = {}): ProviderKeys => ({
  sets: [payments, sms, whatsapp],
  asksForCode: true,
  ...over,
});

/** Nothing failed, unless told otherwise. */
export const failures = (over: Partial<Failures> = {}): Failures => ({
  ...{ isQueueHeard: true, jobs: [], messages: [], messageCount: 0 },
  ...over,
});

export interface Answers {
  readonly board?: UpdatesBoard | Response;
  readonly phones?: PhoneApps;
  readonly keys?: ProviderKeys;
  readonly failures?: Failures | Response;
  /** What a change answers with; the board or the keys as they were otherwise. */
  readonly change?: Response;
}

/** Five minutes after the server last looked: what it says is of now. */
export const TODAY = "2027-01-05T09:05:00.000Z";

/** Shows the page, and keeps what was sent: each change as its path and its body. */
export async function showDeveloper(answers: Answers = {}) {
  setToday(TODAY);
  const sent: { readonly path: string; readonly body: unknown }[] = [];
  const shown = answers.board ?? board();
  const failed = answers.failures ?? failures();
  const reads: Record<string, () => Response> = {
    "/admin/developer/updates": () => (shown instanceof Response ? shown.clone() : ok(shown)),
    "/admin/developer/updates/apps": () => ok(answers.phones ?? phones),
    "/admin/developer/keys": () => ok(answers.keys ?? keys()),
    "/admin/developer/failures": () => (failed instanceof Response ? failed.clone() : ok(failed)),
  };
  const fetch: FetchFn = (input, init) => {
    const path = new URL(String(input)).pathname;
    if (init?.method && init.method !== "GET") {
      sent.push({ path, body: typeof init.body === "string" ? JSON.parse(init.body) : null });
      const isKeys = path.startsWith("/admin/developer/keys");
      const usual = isKeys ? ok(answers.keys ?? keys()) : ok(shown);
      return Promise.resolve(answers.change?.clone() ?? usual);
    }
    return Promise.resolve(reads[path]?.() ?? failure("not_found", 404));
  };
  await renderWithApi(<DeveloperScreen />, fetch);
  return sent;
}
