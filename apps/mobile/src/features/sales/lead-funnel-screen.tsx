import { useMemo, useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";
import { useLeadFunnel, useMe, useStaffAccess } from "@ampm/api-client";
import type { LeadFunnelView, MeResponse } from "@ampm/core";
import {
  Columns,
  EmptyState,
  Icon,
  QueryErrorState,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import {
  FUNNEL_WINDOWS,
  funnelRange,
  funnelWindowLabel,
  sourceBars,
  statusBars,
  type FunnelWindow,
} from "./lead-funnel";
import { FunnelBars } from "./lead-funnel-bars";
import { convertedFinding, leadsNote, rangeInWords, sourceFinding } from "./lead-funnel-words";
import { statusLabel } from "./sales.format";

const FUNNEL_PERMISSION = "reports.lead_source_conversion_funnel.read";

/** What the numbers add up to, in a well under the bars. */
function FunnelNote({ children }: { readonly children: string }) {
  return (
    <View
      className="mt-2 flex-row items-start gap-3 rounded-md bg-surface-inset px-4 py-3"
      testID="funnel-total"
    >
      <Icon name="info" size="md" className="text-primary" />
      <Text weight="semibold" className="min-w-0 flex-1 text-md">
        {children}
      </Text>
    </View>
  );
}

/** How far the leads have got, beside where they came from: side by side from 1024, stacked below. */
function FunnelReport({ view }: { readonly view: LeadFunnelView }) {
  if (view.total === 0) {
    return (
      <EmptyState
        title="No leads in these days"
        description="Choose a longer time to see more."
        testID="funnel-empty"
      />
    );
  }
  const stages = statusBars(view).map(({ status, count, fraction }) => ({
    key: status,
    label: statusLabel(status),
    count,
    fraction,
  }));
  const sources = sourceBars(view).map(({ sourceKey, name, count, fraction }) => ({
    key: sourceKey,
    label: name,
    count,
    fraction,
  }));
  return (
    <Columns ratios={[1, 1]} gap={4.5} testID="funnel-columns">
      <Panel title={convertedFinding(view)} className="grow" testID="funnel-by-stage">
        <FunnelBars bars={stages} />
        <FunnelNote>{leadsNote(view)}</FunnelNote>
      </Panel>
      {sources.length > 0 ? (
        <Panel title={sourceFinding(view)} className="grow" testID="funnel-by-source">
          <FunnelBars bars={sources} />
        </Panel>
      ) : null}
    </Columns>
  );
}

interface BodyProps {
  readonly me: UseQueryResult<MeResponse>;
  readonly canRun: boolean;
  readonly funnel: UseQueryResult<LeadFunnelView>;
}

function FunnelBody({ me, canRun, funnel }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  // A failed /me (an ended session, no network) is not a refusal: without it the role is unknown, so it
  // offers signing in and trying again rather than telling Sales the report is not theirs.
  const failed = me.isError ? me : canRun && funnel.isError ? funnel : null;
  if (failed) {
    return (
      <QueryErrorState
        error={failed.error}
        onRetry={() => void failed.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the report" }}
        forbidden={{
          title: "Not for your role",
          description: "This report is for Sales and the Super Admin.",
        }}
      />
    );
  }
  if (me.isPending) return <Skeleton className="h-64 w-full" testID="funnel-loading" />;
  if (!canRun) {
    return (
      <EmptyState
        title="Not for your role"
        description="This report is for Sales and the Super Admin."
        testID="funnel-forbidden"
      />
    );
  }
  if (!funnel.data) return <Skeleton className="h-64 w-full" testID="funnel-loading" />;
  return <FunnelReport view={funnel.data} />;
}

interface WindowSwitchProps {
  readonly value: FunnelWindow;
  readonly onChange: (window: FunnelWindow) => void;
  /** Tighter on a phone, where it scrolls sideways once the window is too narrow for the four. */
  readonly isPhone: boolean;
}

/** Which days the numbers cover: at the right of the title from 1024, over the cards below that. */
function WindowSwitch({ value, onChange, isPhone }: WindowSwitchProps) {
  return (
    <SegmentedControl
      size={isPhone ? "sm" : "md"}
      scrollable={isPhone}
      options={FUNNEL_WINDOWS.map((option) => ({
        value: option,
        label: funnelWindowLabel(option),
      }))}
      value={value}
      onChange={(next) => {
        const window = FUNNEL_WINDOWS.find((option) => option === next);
        if (window) onChange(window);
      }}
      accessibilityLabel="How far back"
      testID="funnel-window"
    />
  );
}

/**
 * Where leads come from (Admin-Reports, TW-83, AC-01.7): how far the leads of some days have got, and what
 * brought them, each card titled with what its numbers show. Only Sales and the Super Admin hold the
 * report's key, so the hotel team, who may read leads, cannot open it.
 *
 *   <LeadFunnelScreen tabBar={<AppTabBar />} />
 */
export function LeadFunnelScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const back = useBackTo("/leads");
  const { isWide, isDesktop, isRailExpanded } = useWindowClass();
  const me = useMe();
  const canRun = useStaffAccess().holds(FUNNEL_PERMISSION);
  const [window, setWindow] = useState<FunnelWindow>("all");
  const range = useMemo(() => funnelRange(window, Date.now()), [window]);
  const funnel = useLeadFunnel(range, { enabled: canRun });
  const windowSwitch = <WindowSwitch value={window} onChange={setWindow} isPhone={!isWide} />;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Where leads come from"
          subtitle={rangeInWords(range)}
          onBack={isRailExpanded ? undefined : back}
          actions={isDesktop ? windowSwitch : undefined}
          testID="funnel-header"
        />
      }
    >
      <Stack gap={4.5}>
        {isDesktop ? null : windowSwitch}
        <FunnelBody me={me} canRun={canRun} funnel={funnel} />
      </Stack>
    </Screen>
  );
}
