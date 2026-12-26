import { useState } from "react";
import { View } from "react-native";

import { useMe, useRunOfShow, useRunOfShowLink } from "@ampm/api-client";
import type { FunctionRunOfShow, WeddingProjectStaffView, WeddingRunOfShow } from "@ampm/core";
import { Button, EmptyState, SectionError, SegmentedControl, Skeleton, Stack } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";
import { PartHeading } from "@/features/shown-versions/part-heading";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { useMinute } from "@/features/inbox/use-minute";
import { usePageLink } from "@/navigation/use-page-link";

import { CueSheet } from "./cue-sheet";
import { FunctionSheet, type OpenSheet } from "./function-sheet";
import { isGoingOn } from "./live.format";
import { LivePanel } from "./live-panel";
import { RemoveCueSheet, SendSheet } from "./run-of-show-confirms";
import { functionLine, openingFunction, sheetNews } from "./run-of-show.format";
import { LeftBehindNote, NewsCard, OverlapsCard } from "./sheet-cards";
import { ShiftSheet } from "./shift-sheet";
import { SkipSheet } from "./skip-sheet";
import { useLivePresses, type LivePresses } from "./use-live-presses";
import { useRunOfShowPermissions, type RunOfShowPermissions } from "./use-run-of-show-permissions";

const TITLE = "Run of show";

export interface RunOfShowPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const RunOfShowLoading = () => (
  <Stack gap={4.5} testID="run-of-show-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-96 w-full rounded-3xl" />
  </Stack>
);

/** A wedding with no function to run. */
function NoFunctions({ projectId }: { readonly projectId: string }) {
  const { href, onPress } = usePageLink()(weddingFunctionsHref(projectId));
  return (
    <EmptyState
      icon="clock"
      title="No functions yet"
      description="Add the wedding’s functions first. What happens when at each one is kept here."
      action={{ label: "Open functions", variant: "secondary", href, onPress }}
      testID="run-of-show-none"
    />
  );
}

/** The sheet on paper: a file made for each press, opened in a new tab. */
function PrintButton({
  projectId,
  functionId,
}: Readonly<Record<"projectId" | "functionId", string>>) {
  const link = useRunOfShowLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(functionId, callbacks));
  return (
    <Button
      variant="secondary"
      icon="printer"
      loading={link.isPending}
      onPress={open}
      testID="run-of-show-print"
    >
      Print
    </Button>
  );
}

interface OpenProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly open: (sheet: OpenSheet) => void;
}

function Heading({ projectId, entry, may, open }: OpenProps) {
  const { canSend, next } = sheetNews(entry);
  const { function: fn, cues, sent, isLive } = entry;
  const hasPaper = (cues ?? sent?.cues ?? []).length > 0;
  const send = {
    label: `Send version ${next} to the crew`,
    icon: "send",
    onPress: () => open({ sheet: "send", target: entry }),
    testID: "run-of-show-to-crew",
  } as const;
  return (
    <PartHeading
      title={TITLE}
      // While it goes on the live view names it, and stands as high on a phone as it can.
      standing={isGoingOn(fn) ? undefined : functionLine(fn)}
      // Once it has begun everybody reads the one sheet, and there is nothing left to send.
      add={may.canWrite && canSend && !isLive ? send : undefined}
      beside={hasPaper ? <PrintButton projectId={projectId} functionId={fn.id} /> : null}
    />
  );
}

/** What to look at before the sheet goes to the crew; only for those who work on it. */
function SideCards({ entry, may, open }: OpenProps) {
  const { changes, overlaps } = sheetNews(entry);
  if (entry.cues === null || entry.isLive) return null;
  if (changes.length === 0 && overlaps.length === 0) return null;
  const { function: fn } = entry;
  return (
    <Stack gap={4.5} className="lg:w-80">
      <NewsCard entry={entry} />
      <OverlapsCard
        entry={entry}
        onLook={
          may.canChange ? (cue) => open({ sheet: "cue", target: { function: fn, cue } }) : undefined
        }
      />
    </Stack>
  );
}

interface SheetsProps {
  readonly projectId: string;
  readonly data: WeddingRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly open: OpenSheet | null;
  readonly onClose: () => void;
  readonly presses: LivePresses;
}

function Sheets({
  projectId,
  data: { people, vendors },
  may,
  open,
  onClose,
  presses,
}: SheetsProps) {
  const at = { projectId, onClose };
  return (
    <>
      <SkipSheet target={open?.sheet === "skip" ? open.target : null} {...{ presses, onClose }} />
      {may.canChange ? (
        <CueSheet
          {...at}
          {...{ people, vendors, isVendorsOnly: may.isVendorsOnly }}
          target={open?.sheet === "cue" ? open.target : null}
        />
      ) : null}
      {may.canWrite ? (
        <>
          <ShiftSheet {...at} target={open?.sheet === "shift" ? open.target : null} />
          <SendSheet {...at} target={open?.sheet === "send" ? open.target : null} />
        </>
      ) : null}
      {may.canRemove ? (
        <RemoveCueSheet {...at} target={open?.sheet === "remove" ? open.target : null} />
      ) : null}
    </>
  );
}

interface ShownProps extends RunOfShowPageProps {
  readonly data: WeddingRunOfShow;
}
interface OneFunctionProps extends ShownProps {
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  readonly asked: OpenSheet | null;
  readonly ask: (sheet: OpenSheet | null) => void;
}

/** One function's sheet, and beside it what is now while the function goes on. */
function OneFunction({ wedding, data, entry, may, now, asked, ask }: OneFunctionProps) {
  const projectId = wedding.id;
  const presses = useLivePresses(projectId, entry);
  const at = { projectId, entry, may, open: ask };
  const isOn = isGoingOn(entry.function);
  return (
    <>
      <View className="gap-4.5 lg:flex-row lg:items-start">
        {isOn ? (
          <LivePanel
            {...{ wedding, entry, may, now, presses }}
            onSkip={(target) => ask({ sheet: "skip", target })}
          />
        ) : null}
        <FunctionSheet {...at} {...{ now }} presses={isOn ? presses : null} className="lg:flex-1" />
        <SideCards {...at} />
      </View>
      <Sheets {...{ projectId, data, may, open: asked, presses, onClose: () => ask(null) }} />
    </>
  );
}

function Functions({ wedding, data }: ShownProps) {
  const projectId = wedding.id;
  const may = useRunOfShowPermissions(wedding);
  const now = useMinute();
  const [chosen, setChosen] = useState<string | null>(null);
  const [asked, ask] = useState<OpenSheet | null>(null);
  const { functions } = data;
  const entry =
    functions.find(({ function: fn }) => fn.id === chosen) ?? openingFunction(functions, now);
  if (!entry) return <NoFunctions projectId={projectId} />;
  return (
    <Stack gap={4.5} testID="wedding-run-of-show">
      <Heading {...{ projectId, entry, may }} open={ask} />
      {functions.length > 1 ? (
        <SegmentedControl
          accessibilityLabel="Functions"
          scrollable
          options={functions.map(({ function: fn }) => ({ value: fn.id, label: fn.name }))}
          value={entry.function.id}
          onChange={setChosen}
          testID="run-of-show-functions"
        />
      ) : null}
      {may.canWrite ? <LeftBehindNote projectId={projectId} entry={entry} now={now} /> : null}
      <OneFunction {...{ wedding, data, entry, may, now, asked, ask }} key={entry.function.id} />
    </Stack>
  );
}

function OpenRunOfShow({ wedding }: RunOfShowPageProps) {
  const { data, isError, error, refetch } = useRunOfShow(wedding.id);
  if (!data) {
    if (!isError) return <RunOfShowLoading />;
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  return <Functions wedding={wedding} data={data} />;
}

/**
 * TW-73, what happens when at a wedding's functions (Admin-RunOfShow, D-407, D-408): one function at a time, what is new
 * since the crew's version, and the sheet on paper.
 *
 *   <RunOfShowPage wedding={wedding} />
 */
export function RunOfShowPage({ wedding }: RunOfShowPageProps) {
  const { canOpen } = useRunOfShowPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <RunOfShowLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="The run of show isn’t part of your role" />;
  return <OpenRunOfShow wedding={wedding} />;
}
