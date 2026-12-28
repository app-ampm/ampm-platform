import {
  appPlatform,
  type AppPlatform,
  type MadeApp,
  type PhoneApp,
  type SentUpdate,
} from "@ampm/core";
import { z } from "zod";

/** The part of Expo's answer the page reads, and the question for it. */
export const PHONES_QUERY = `query($name: String!, $channel: String!) {
  app {
    byFullName(fullName: $name) {
      ios: builds(offset: 0, limit: 10, platform: IOS) { ...Made }
      android: builds(offset: 0, limit: 10, platform: ANDROID) { ...Made }
      updateBranchByName(name: $channel) {
        updates(offset: 0, limit: 40) { group platform message createdAt gitCommitHash runtime { version } }
      }
    }
  }
}
fragment Made on Build { id status appVersion appBuildVersion completedAt gitCommitHash runtime { version } }`;

const runtime = z.object({ version: z.string() }).nullable();
const expoBuild = z.object({
  id: z.string(),
  status: z.string(),
  appVersion: z.string().nullable(),
  appBuildVersion: z.string().nullable(),
  completedAt: z.string().nullable(),
  gitCommitHash: z.string().nullable(),
  runtime,
});
const expoUpdate = z.object({
  group: z.string(),
  platform: z.string(),
  message: z.string().nullable(),
  createdAt: z.string(),
  gitCommitHash: z.string().nullable(),
  runtime,
});
const phonesAnswer = z.object({
  app: z.object({
    byFullName: z.object({
      ios: z.array(expoBuild),
      android: z.array(expoBuild),
      updateBranchByName: z.object({ updates: z.array(expoUpdate) }).nullable(),
    }),
  }),
});

type ExpoBuild = z.infer<typeof expoBuild>;
type ExpoUpdate = z.infer<typeof expoUpdate>;

const IS_BEING_MADE = new Set(["NEW", "IN_QUEUE", "IN_PROGRESS"]);
const iso = (at: string) => new Date(at).toISOString();

/** Expo lists the newest first. An update fits an app of the same runtime alone: any other phone never takes it. */
function toPhoneApp(
  platform: AppPlatform,
  builds: readonly ExpoBuild[],
  updates: readonly ExpoUpdate[],
): PhoneApp {
  const [newest] = builds;
  const finished = builds.find(({ status }) => status === "FINISHED");
  const update = updates.find(
    (sent) => sent.platform === platform && sent.runtime?.version === finished?.runtime?.version,
  );
  const failed = newest?.status === "ERRORED" ? "failed" : "no";
  return {
    platform,
    build: finished
      ? {
          version: finished.appVersion,
          number: finished.appBuildVersion,
          madeAt: finished.completedAt ? iso(finished.completedAt) : null,
          commit: finished.gitCommitHash,
        }
      : null,
    making: newest && IS_BEING_MADE.has(newest.status) ? "yes" : failed,
    update:
      finished && update
        ? {
            message: update.message ?? "",
            sentAt: iso(update.createdAt),
            commit: update.gitCommitHash,
          }
        : null,
  };
}

const HISTORY = 10;
const OUTCOMES: Readonly<Record<string, MadeApp["outcome"]>> = {
  FINISHED: "made",
  ERRORED: "failed",
  CANCELED: "stopped",
  PENDING_CANCEL: "stopped",
};

/** An app's own page on expo.dev: "@owner/name" is where its project is. */
const buildUrl = (project: string, id: string): string => {
  const [owner, name] = project.replace("@", "").split("/").map(encodeURIComponent);
  return `https://expo.dev/accounts/${owner}/projects/${name}/builds/${encodeURIComponent(id)}`;
};

const toMade = (platform: AppPlatform, build: ExpoBuild, project: string): MadeApp => ({
  id: build.id,
  platform,
  version: build.appVersion,
  number: build.appBuildVersion,
  outcome: OUTCOMES[build.status] ?? "making",
  madeAt: build.completedAt ? iso(build.completedAt) : null,
  commit: build.gitCommitHash,
  url: buildUrl(project, build.id),
});

/** Expo keeps an update that went to both systems as two of one group. */
function toSent(updates: readonly ExpoUpdate[]): SentUpdate[] {
  const groups = new Map<string, SentUpdate>();
  for (const { group, platform, message, createdAt, gitCommitHash } of updates) {
    const system = appPlatform.safeParse(platform);
    const known = groups.get(group);
    groups.set(group, {
      ...(known ?? { id: group, message: message ?? "", sentAt: iso(createdAt) }),
      commit: gitCommitHash,
      platforms: [...(known?.platforms ?? []), ...(system.success ? [system.data] : [])],
    });
  }
  return [...groups.values()].slice(0, HISTORY);
}

/** An app that is still being made is newer than any that ended. */
const newestFirst = (one: MadeApp, other: MadeApp): number =>
  (other.madeAt ?? "9").localeCompare(one.madeAt ?? "9");

/** Both phone systems with what was made and sent for them, or null when Expo's answer isn't one this version can read. */
export function toPhoneApps(
  data: unknown,
  project: string,
): { apps: PhoneApp[]; made: MadeApp[]; sent: SentUpdate[] } | null {
  const answer = phonesAnswer.safeParse(data);
  if (!answer.success) return null;
  const { updateBranchByName, ...builds } = answer.data.app.byFullName;
  const updates = updateBranchByName?.updates ?? [];
  const systems = appPlatform.options;
  return {
    apps: systems.map((platform) => toPhoneApp(platform, builds[platform], updates)),
    made: systems
      .flatMap((platform) => builds[platform].map((build) => toMade(platform, build, project)))
      .toSorted(newestFirst)
      .slice(0, HISTORY),
    sent: toSent(updates),
  };
}
