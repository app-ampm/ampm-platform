import { useState } from "react";
import { View } from "react-native";

import { usePhoneApps, useProviderKeys, useUpdatesBoard } from "@ampm/api-client";
import { QueryErrorState, Stack, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { RowsLoading } from "@/features/admin/rows-loading";
import { useGoToSignIn } from "@/navigation/sign-in";

import { AttentionCard } from "./attention-card";
import type { AttentionItem } from "./attention-item";
import { JobRunning } from "./job-running";
import type { Known } from "./knowledge";
import { OpenSystem } from "./open-system";
import { SystemTiles } from "./system-tiles";
import { useDeveloperPlace } from "./use-developer-place";
import { usePanelInView } from "./use-panel-in-view";

interface SystemsProps {
  readonly known: Known;
  readonly failed: { readonly phones: boolean; readonly keys: boolean };
}

/** Everything on one page at a desk; on a phone the overview first, and an opened system on a page to itself. */
function Systems({ known, failed }: SystemsProps) {
  const isWide = useLayoutAt("md");
  const { system, openSystem, openTab } = useDeveloperPlace();
  const open = system ?? (isWide ? "live" : null);
  // Counted, as what is asked for may be open already: at a desk one of the four always is.
  const [asked, setAsked] = useState(0);
  const panel = usePanelInView(open ?? "", asked);
  const now = new Date();
  const onKeys = (): void => openTab("keys");
  const go = (to: AttentionItem["to"]): void => {
    if (to === "keys") return onKeys();
    openSystem(to);
    setAsked(asked + 1);
  };
  const shown = open ? (
    <OpenSystem system={open} known={known} failed={failed} now={now} onKeys={onKeys} />
  ) : null;
  if (!isWide && shown) {
    return (
      <Stack gap={3}>
        <BackLink label="Overview" onPress={() => openSystem(null)} testID="developer-overview" />
        {shown}
      </Stack>
    );
  }
  return (
    <>
      <AttentionCard known={known} now={now} onGo={go} />
      <SystemTiles known={known} now={now} open={open} onOpen={openSystem} />
      <View ref={panel}>{shown}</View>
    </>
  );
}

/**
 * What is live and what is new (D-437, D-440): what needs the Super Admin, then the four things this page watches, one of
 * them open with all there is to know of it. It reads itself again while something runs.
 */
export function UpdatesTab() {
  const goToSignIn = useGoToSignIn();
  const query = useUpdatesBoard();
  const { data: board } = query;
  const phones = usePhoneApps(board?.history[0]?.id);
  const keys = useProviderKeys();
  if (query.isPending) return <RowsLoading testID="developer-loading" />;
  if (!board) {
    return (
      <QueryErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the updates" }}
        forbidden={{
          title: "Only for the Super Admin",
          description: "Nobody else can open this page.",
        }}
      />
    );
  }
  return (
    <Stack gap={4.5}>
      {board.current ? <JobRunning job={board.current} isAway={query.isError} /> : null}
      <Systems
        known={{ board, phones: phones.data, keys: keys.data }}
        failed={{ phones: phones.isError, keys: keys.isError }}
      />
    </Stack>
  );
}
