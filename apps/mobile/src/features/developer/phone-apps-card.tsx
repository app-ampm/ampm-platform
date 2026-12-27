import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import {
  formatMoment,
  updateRefusal,
  type PhoneApp,
  type PhoneApps,
  type UpdatesBoard,
} from "@ampm/core";
import { Button, Row, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { NewApp } from "./new-app";
import { SendUpdate } from "./send-update";
import { buildWords, hasLiveVersion, PLATFORM_WORDS } from "./updates.words";

const WHY_NOT = {
  no_key: "Paste Expo’s token under Keys, and the phone apps show up here.",
  key_refused: "Expo no longer takes the token AMPM has. Paste a new one under Keys.",
  no_answer: "Expo doesn’t answer just now. Try again in a minute.",
} as const;

function appRow(app: PhoneApp, board: UpdatesBoard): FactRow {
  const { platform, build, making, update } = app;
  const isLive = build !== null && hasLiveVersion(app, board.report);
  const lines = [
    update ? `Last update: ${update.message}, ${formatMoment(update.sentAt)}` : null,
    making === "yes" ? "Expo is making a new one now" : null,
    making === "failed" ? "Expo couldn’t make the last one. Its page on expo.dev says why" : null,
  ];
  return {
    key: platform,
    label: PLATFORM_WORDS[platform],
    value: buildWords(app) ?? "No app made yet",
    detail: lines.filter(Boolean).join(". ") || undefined,
    trailing: isLive ? <StatusChip label="Up to date" tone="success" /> : undefined,
  };
}

function Apps({
  apps,
  board,
}: {
  readonly apps: readonly PhoneApp[];
  readonly board: UpdatesBoard;
}) {
  const made = apps.filter(({ build }) => build !== null);
  const behind = made.filter((app) => !hasLiveVersion(app, board.report));
  const refusal = updateRefusal("app_update", board);
  const isWaiting = refusal !== null;
  return (
    <>
      <FactRows items={apps.map((app) => appRow(app, board))} />
      {behind.length > 0 ? (
        <Text tone="muted">
          An update brings the phones to the version that is live. It arrives when somebody next
          opens the app. A new app is only needed when Expo says that an update isn’t enough.
        </Text>
      ) : null}
      {refusal === "wedding_live" && made.length > 0 ? (
        <Text tone="muted" testID="developer-phones-reason">
          A wedding is on. The phones keep the app they have until it is over.
        </Text>
      ) : null}
      <Row gap={3} wrap>
        {behind.length > 0 ? <SendUpdate isDisabled={isWaiting} /> : null}
        {made.map((app) => (
          <NewApp
            key={app.platform}
            platform={app.platform}
            isDisabled={isWaiting || app.making === "yes"}
          />
        ))}
      </Row>
    </>
  );
}

/** Why Expo can't be asked, and the way to the tab that changes it. */
function NotKnown({ state }: { readonly state: keyof typeof WHY_NOT }) {
  const router = useRouter();
  return (
    <Stack gap={3}>
      <Text tone="muted">{WHY_NOT[state]}</Text>
      {state === "no_answer" ? null : (
        <Row>
          <Button
            variant="secondary"
            size="sm"
            icon="key"
            onPress={() => router.setParams({ tab: "keys" })}
            testID="developer-to-keys"
          >
            Open Keys
          </Button>
        </Row>
      )}
    </Stack>
  );
}

export interface PhoneAppsCardProps {
  readonly board: UpdatesBoard;
  readonly phones: Pick<UseQueryResult<PhoneApps>, "data" | "isError">;
}

/** The apps on the phones, as Expo knows them: the one that is out there, its last update, and the way to a newer one. */
export function PhoneAppsCard({ board, phones: { data, isError } }: PhoneAppsCardProps) {
  return (
    <Panel title="Phone apps" testID="developer-phones">
      {data?.state === "known" ? (
        <Apps apps={data.apps} board={board} />
      ) : data || isError ? (
        <NotKnown state={data?.state ?? "no_answer"} />
      ) : (
        <Skeleton className="h-12 w-full" />
      )}
    </Panel>
  );
}
