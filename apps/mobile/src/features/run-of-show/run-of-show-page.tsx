import { useState } from "react";
import { View } from "react-native";

import { useMe, useRunOfShow } from "@ampm/api-client";
import type { FunctionRunOfShow, WeddingProjectStaffView, WeddingRunOfShow } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useMinute } from "@/features/inbox/use-minute";
import { FunctionChips } from "@/features/wedding-readiness/function-chips";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { CueSheet } from "./cue-sheet";
import type { OpenSheet } from "./function-sheet";
import { HeadActions, isToSend, type HeadActionsProps } from "./head-actions";
import { isGoingOn } from "./live.format";
import { LivePanel } from "./live-panel";
import { PageSheet } from "./page-sheet";
import { RemoveCueSheet, SendSheet } from "./run-of-show-confirms";
import { leftBehind, openingFunction, sheetNews } from "./run-of-show.format";
import { LeftBehindNote, NewsCard, OverlapsCard } from "./sheet-cards";
import { ShiftSheet } from "./shift-sheet";
import { SkipSheet } from "./skip-sheet";
import { useLivePresses, type LivePresses } from "./use-live-presses";
import { useRunOfShowPermissions, type RunOfShowPermissions } from "./use-run-of-show-permissions";

export interface RunOfShowPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const RunOfShowLoading = () => (
  <View className="gap-6" testID="run-of-show-loading">
    <Skeleton className="h-11 w-3/5 rounded-md" />
    <Skeleton className="h-96 w-full rounded-md" />
  </View>
);

/** A wedding with no function to run. */
function NoFunctions({ projectId }: { readonly projectId: string }) {
  const { href, onPress } = usePageLink()(weddingFunctionsHref(projectId));
  return (
    <EmptyState
      icon="party"
      title="No functions yet"
      description="Add the wedding’s functions first. What happens when at each one is kept here."
      action={{ label: "Open functions", variant: "secondary", href, onPress }}
      testID="run-of-show-none"
    />
  );
}

/** What to look at before the sheet goes to the crew; only for those who work on it. */
function BeforeItIsSent({ entry, may, open }: HeadActionsProps) {
  if (entry.cues === null || entry.isLive) return null;
  const { function: fn } = entry;
  return (
    <>
      <OverlapsCard
        entry={entry}
        onLook={
          may.canChange ? (cue) => open({ sheet: "cue", target: { function: fn, cue } }) : undefined
        }
      />
      <NewsCard entry={entry} />
    </>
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

/** Whether something stands beside the sheet: without it the sheet has the whole width. */
function hasSide(entry: FunctionRunOfShow, may: RunOfShowPermissions): boolean {
  if (isGoingOn(entry.function) || (may.canWrite && leftBehind(entry) !== null)) return true;
  const { changes, overlaps } = sheetNews(entry);
  return entry.cues !== null && !entry.isLive && changes.length + overlaps.length > 0;
}

/** On the night a phone has what is now as high as it can: what is done with the sheet stands under it. */
const useIsActionsLow = (entry: FunctionRunOfShow | undefined): boolean =>
  !useLayoutAt("md") && entry !== undefined && isGoingOn(entry.function);

/** One function's sheet, and beside it what is now while the function goes on. */
function OneFunction({ wedding, data, entry, may, now, asked, ask }: OneFunctionProps) {
  const projectId = wedding.id;
  const presses = useLivePresses(projectId, entry);
  const at = { projectId, entry, may, open: ask };
  const isOn = isGoingOn(entry.function);
  const actions = useIsActionsLow(entry) ? <HeadActions {...at} isLow /> : null;
  const isBeside = hasSide(entry, may);
  const side = (
    <>
      {isOn ? (
        <LivePanel
          {...{ wedding, entry, may, now, presses }}
          onSkip={(target) => ask({ sheet: "skip", target })}
        />
      ) : null}
      {may.canWrite ? <LeftBehindNote projectId={projectId} entry={entry} now={now} /> : null}
    </>
  );
  return (
    <>
      {/* One layout with the side or without: the first change brings it, and must not fold a row shut. */}
      <PageColumns
        {...{ look: "close", ratio: 1.3, at: "xl" }}
        isSideFirst
        isWholeAlone
        main={<PageSheet {...{ ...at, now, actions }} presses={isOn ? presses : null} />}
        side={isBeside ? side : null}
        foot={isBeside ? <BeforeItIsSent {...at} /> : null}
      />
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
  const isHigh = !useIsActionsLow(entry);
  const actions =
    entry && isHigh ? <HeadActions {...{ projectId, entry, may }} open={ask} /> : undefined;
  return (
    <>
      <WeddingHead wedding={wedding} section="run-of-show" actions={actions} />
      {entry ? (
        <View className="gap-6" testID="wedding-run-of-show">
          <FunctionChips
            functions={functions.map((it) => ({
              id: it.function.id,
              name: it.function.name,
              isWaiting: may.canWrite && isToSend(it),
            }))}
            shownId={entry.function.id}
            onShow={setChosen}
            testID="run-of-show-functions"
          />
          <OneFunction
            {...{ wedding, data, entry, may, now, asked, ask }}
            key={entry.function.id}
          />
        </View>
      ) : (
        <NoFunctions projectId={projectId} />
      )}
    </>
  );
}

function OpenRunOfShow({ wedding }: RunOfShowPageProps) {
  const { data, isError, error, refetch } = useRunOfShow(wedding.id);
  if (data) return <Functions wedding={wedding} data={data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="run-of-show" />
      {isError ? (
        <SectionError title="Run of show" error={error} onRetry={() => void refetch()} />
      ) : (
        <RunOfShowLoading />
      )}
    </>
  );
}

/**
 * TW-73, what happens when at a wedding's functions (ATasks, D-407, D-408): one function at a time, what is new since the
 * crew's version, and the sheet on paper.
 *
 *   <RunOfShowPage wedding={wedding} />
 */
export function RunOfShowPage({ wedding }: RunOfShowPageProps) {
  const { canOpen } = useRunOfShowPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenRunOfShow wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="run-of-show" />
      {isKnown ? (
        <EmptyState icon="lock" title="The run of show isn’t part of your role" />
      ) : (
        <RunOfShowLoading />
      )}
    </>
  );
}
