import {
  updateRefusal,
  type PhoneApps,
  type ServerReport,
  type UpdateJob,
  type UpdatesBoard,
} from "@ampm/core";
import { Button, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Fold } from "@/components/fold";

import { gitHubLinks } from "./github-links";
import { JobsTable } from "./jobs-table";
import { reportNow, type Known } from "./knowledge";
import { MadeTable } from "./made-table";
import { NewApp } from "./new-app";
import { PhoneAppPart } from "./phone-app-part";
import { isPhoneBehind } from "./phone-changes";
import { SendUpdate } from "./send-update";
import { SentTable } from "./sent-table";
import { SystemPanel } from "./system-panel";

type KnownPhones = Extract<PhoneApps, { state: "known" }>;

const WHY_NOT: Readonly<Record<Exclude<PhoneApps["state"], "known">, string>> = {
  no_key: "Paste Expo’s token under Keys, and the phone apps show up here.",
  key_refused: "Expo no longer takes the token AMPM has. Paste a new one under Keys.",
  no_answer: "Expo doesn’t answer just now. Try again in a minute.",
};

const isOfThePhones = ({ kind }: UpdateJob): boolean =>
  kind === "app_update" || kind === "app_build";

const linksOf = (report: ServerReport | null) =>
  report?.github ? gitHubLinks(report.github.repository) : null;

interface AppsProps {
  readonly phones: KnownPhones;
  readonly board: UpdatesBoard;
  readonly now: Date;
}

/** What may be done about the phones, each only after another question. */
function Actions({ phones: { apps }, board }: AppsProps) {
  const made = apps.filter(({ build }) => build !== null);
  const refusal = updateRefusal("app_update", board);
  const isWaiting = refusal !== null;
  const { asksForCode } = board;
  // Also where nobody can tell: an update may be what settles it.
  const isPerhapsBehind = made.some((app) => isPhoneBehind(app, reportNow(board)) !== false);
  if (made.length === 0) return null;
  return (
    <Stack gap={3} className="pt-3">
      {refusal === "wedding_live" ? (
        <Text tone="muted" testID="developer-phones-reason">
          A wedding is on. The phones keep the app they have until it is over.
        </Text>
      ) : null}
      <Row gap={3} wrap>
        {isPerhapsBehind ? <SendUpdate isDisabled={isWaiting} asksForCode={asksForCode} /> : null}
        {made.map(({ platform, making }) => (
          <NewApp
            key={platform}
            {...{ platform, asksForCode }}
            isDisabled={isWaiting || making === "yes"}
          />
        ))}
      </Row>
    </Stack>
  );
}

function Apps({ phones, board, now }: AppsProps) {
  const { apps, project, channel, made, sent } = phones;
  const links = linksOf(board.report);
  return (
    <>
      {apps.map((app) => (
        <PhoneAppPart
          key={app.platform}
          app={app}
          report={reportNow(board)}
          links={links}
          now={now}
        />
      ))}
      <Actions phones={phones} board={board} now={now} />
      <Fold label="Advanced: Expo and history" testID="developer-phones-more">
        <FactRows
          items={[
            { key: "project", label: "On Expo", value: project },
            {
              ...{ key: "channel", label: "Goes to", value: `The “${channel}” channel` },
              detail: "TestFlight and the Android test app. The store apps are not out yet",
            },
          ]}
        />
        <SentTable sent={sent} links={links} now={now} />
        <MadeTable made={made} links={links} now={now} />
        <JobsTable jobs={board.history.filter(isOfThePhones)} links={links} now={now} />
      </Fold>
    </>
  );
}

export interface PhonesSystemProps {
  readonly known: Known;
  /** Expo's side couldn't be read. */
  readonly isError: boolean;
  readonly now: Date;
  readonly onKeys: () => void;
}

/** Why Expo can't be asked, and the way to the tab that changes it. */
function NotKnown({ state, onKeys }: NotKnownProps) {
  return (
    <Stack gap={3}>
      <Text>{WHY_NOT[state]}</Text>
      {state === "no_answer" ? null : (
        <Row>
          <Button variant="secondary" icon="key" onPress={onKeys} testID="developer-to-keys">
            Open Keys
          </Button>
        </Row>
      )}
    </Stack>
  );
}

interface NotKnownProps extends Pick<PhonesSystemProps, "onKeys"> {
  readonly state: keyof typeof WHY_NOT;
}

/** The apps on the phones, as Expo knows them: what is out there, what they lack, and the way to a newer one. */
export function PhonesSystem({ known, isError, now, onKeys }: PhonesSystemProps) {
  const { board, phones } = known;
  return (
    <SystemPanel system="phones" known={known} now={now}>
      {phones?.state === "known" ? (
        <Apps phones={phones} board={board} now={now} />
      ) : phones || isError ? (
        <NotKnown state={phones?.state ?? "no_answer"} onKeys={onKeys} />
      ) : (
        <Skeleton className="h-12 w-full" />
      )}
    </SystemPanel>
  );
}
