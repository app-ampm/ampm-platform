import type { PhoneApp, ServerReport } from "@ampm/core";
import { Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { Fold } from "@/components/fold";
import { ChangesTable } from "./changes-table";
import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import { isPhoneBehind, lackingWords, phoneChanges, type PhoneChanges } from "./phone-changes";
import { appNumber, PLATFORM_WORDS, shortCommit, whenIn } from "./updates.words";

export interface PhoneAppPartProps {
  readonly app: PhoneApp;
  readonly report: ServerReport | null;
  readonly links: GitHubLinks | null;
  readonly now: Date;
}

const fromVersion = (commit: string | null): string =>
  commit ? `, from version ${shortCommit(commit)}` : "";

/** Whether an update is enough. Expo has the last word: it is asked when one is sent. */
function newAppRow({ forNewApp }: PhoneChanges): FactRow {
  const [first] = forNewApp;
  return {
    ...{ key: "new-app", label: "New app needed?" },
    value: first ? "Perhaps" : "No, an update is enough",
    detail: first
      ? `“${first.subject}” changed the app itself. If Expo refuses the update, make a new app.`
      : undefined,
  };
}

function lacksWords(lacks: PhoneChanges | null, isBehind: boolean | null): string {
  if (isBehind === false) return "Nothing";
  return lacks ? lackingWords(lacks) : "Not known now";
}

function factsOf({ app, report, now }: PhoneAppPartProps): readonly FactRow[] {
  const { build, update, making } = app;
  if (!build) {
    return [{ key: "app", label: "App", value: "None made yet" }];
  }
  const lacks = phoneChanges(app, report);
  const isBehind = isPhoneBehind(app, report);
  const facts: readonly (FactRow | null)[] = [
    {
      ...{ key: "app", label: "App", value: appNumber(build) ?? "Made" },
      detail: `Made ${build.madeAt ? whenIn(build.madeAt, now) : "earlier"}${fromVersion(build.commit)}`,
      trailing: isBehind === false ? <StatusMark label="Up to date" tone="success" /> : undefined,
    },
    {
      ...{
        key: "update",
        label: "Last update",
        value: update?.message ?? "None since it was made",
      },
      detail: update
        ? `Sent ${whenIn(update.sentAt, now)}${fromVersion(update.commit)}`
        : undefined,
    },
    { key: "lacks", label: "Not in it yet", value: lacksWords(lacks, isBehind) },
    lacks && isBehind ? newAppRow(lacks) : null,
    making === "no"
      ? null
      : {
          ...{ key: "making", label: "New app" },
          value: making === "yes" ? "Expo is making one now" : "Expo couldn’t make the last one",
          detail: making === "yes" ? undefined : "Its page on expo.dev says why",
        },
  ];
  return facts.filter((fact) => fact !== null);
}

/** One kind of phone: the app that is out there, the update it took last, and what it lacks. */
export function PhoneAppPart(props: PhoneAppPartProps) {
  const { app, report, links, now } = props;
  const lacks = phoneChanges(app, report);
  return (
    <PanelPart title={PLATFORM_WORDS[app.platform]} testID={`developer-phone-${app.platform}`}>
      <FactRows items={factsOf(props)} />
      {lacks && lacks.changes.length > 0 ? (
        <Fold label="See what it lacks" testID={`developer-lacks-${app.platform}`}>
          <ChangesTable changes={lacks.changes} links={links} now={now} />
          {lacks.hasMore ? <Text tone="muted">And older ones before these.</Text> : null}
        </Fold>
      ) : null}
    </PanelPart>
  );
}
