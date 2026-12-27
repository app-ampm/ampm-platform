import { appPlatform, type AppPlatform, type PhoneApp } from "@ampm/core";
import { z } from "zod";

/** The part of Expo's answer the page reads, and the question for it. */
export const PHONES_QUERY = `query($name: String!, $channel: String!) {
  app {
    byFullName(fullName: $name) {
      ios: builds(offset: 0, limit: 10, platform: IOS) { ...Made }
      android: builds(offset: 0, limit: 10, platform: ANDROID) { ...Made }
      updateBranchByName(name: $channel) {
        updates(offset: 0, limit: 20) { platform message createdAt gitCommitHash runtime { version } }
      }
    }
  }
}
fragment Made on Build { status appVersion appBuildVersion completedAt gitCommitHash runtime { version } }`;

const runtime = z.object({ version: z.string() }).nullable();
const madeApp = z.object({
  status: z.string(),
  appVersion: z.string().nullable(),
  appBuildVersion: z.string().nullable(),
  completedAt: z.string().nullable(),
  gitCommitHash: z.string().nullable(),
  runtime,
});
const sentUpdate = z.object({
  platform: z.string(),
  message: z.string().nullable(),
  createdAt: z.string(),
  gitCommitHash: z.string().nullable(),
  runtime,
});
const phonesAnswer = z.object({
  app: z.object({
    byFullName: z.object({
      ios: z.array(madeApp),
      android: z.array(madeApp),
      updateBranchByName: z.object({ updates: z.array(sentUpdate) }).nullable(),
    }),
  }),
});

type MadeApp = z.infer<typeof madeApp>;
type SentUpdate = z.infer<typeof sentUpdate>;

const IS_BEING_MADE = new Set(["NEW", "IN_QUEUE", "IN_PROGRESS"]);
const iso = (at: string) => new Date(at).toISOString();

/** Expo lists the newest first. An update fits an app of the same runtime alone: any other phone never takes it. */
function toPhoneApp(
  platform: AppPlatform,
  builds: readonly MadeApp[],
  updates: readonly SentUpdate[],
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

/** Both phone systems, or null when Expo's answer isn't one this version can read. */
export function toPhoneApps(data: unknown): PhoneApp[] | null {
  const answer = phonesAnswer.safeParse(data);
  if (!answer.success) return null;
  const { updateBranchByName, ...builds } = answer.data.app.byFullName;
  const updates = updateBranchByName?.updates ?? [];
  return appPlatform.options.map((platform) => toPhoneApp(platform, builds[platform], updates));
}
