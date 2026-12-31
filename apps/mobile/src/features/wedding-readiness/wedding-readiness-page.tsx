import { useState } from "react";
import { View } from "react-native";

import { useMe, useReadiness, useStartReadiness } from "@ampm/api-client";
import type {
  FunctionChecks as Entry,
  WeddingProjectStaffView,
  WeddingReadiness,
} from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { AnswerExceptionSheet } from "./answer-exception-sheet";
import { AskExceptionSheet } from "./ask-exception-sheet";
import { CheckSheet } from "./check-sheet";
import { AskException, ExceptionCards } from "./exception-cards";
import { excusable, FunctionChecks, type ReadinessSheet } from "./function-checks";
import { FunctionGate } from "./function-gate";
import { FunctionMoveSheet } from "./function-move-sheet";
import { functionMoves, goldFunctionId } from "./function-moves";
import { FunctionTiles } from "./function-tiles";
import { askedFor, firstShown, readyWords } from "./readiness.format";
import { StuckSheet } from "./stuck-sheet";
import { useReadinessPermissions, type ReadinessPermissions } from "./use-readiness-permissions";

export interface WeddingReadinessPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const Loading = () => (
  <View className="gap-9" testID="readiness-loading">
    <Skeleton className="h-28 w-full rounded-md" />
    <Skeleton className="h-72 w-full rounded-md" />
  </View>
);

/** A wedding with no function to be ready for. */
function NoFunctions({ projectId }: { readonly projectId: string }) {
  const { href, onPress } = usePageLink()(weddingFunctionsHref(projectId));
  return (
    <EmptyState
      icon="list-checks"
      title="No functions yet"
      description="Add the wedding’s functions first. What has to be right before each one is kept here."
      action={{ label: "Open functions", variant: "secondary", href, onPress }}
      testID="readiness-none"
    />
  );
}

interface SheetsProps {
  readonly projectId: string;
  readonly people: WeddingReadiness["people"];
  readonly may: ReadinessPermissions;
  readonly open: ReadinessSheet | null;
  readonly onClose: () => void;
}

function Sheets({ projectId, people, may, open, onClose }: SheetsProps) {
  const at = { projectId, onClose };
  return (
    <>
      <FunctionMoveSheet {...at} ask={open?.sheet === "move" ? open.target : null} />
      {may.canWrite ? (
        <CheckSheet
          {...at}
          people={people}
          canLetGo={may.canAllow}
          target={open?.sheet === "check" ? open.target : null}
        />
      ) : null}
      {may.canMark ? (
        <>
          <StuckSheet {...at} target={open?.sheet === "stuck" ? open.target : null} />
          <AskExceptionSheet {...at} among={open?.sheet === "ask" ? open.target : null} />
        </>
      ) : null}
      {may.canAllow ? (
        <AnswerExceptionSheet {...at} target={open?.sheet === "answer" ? open.target : null} />
      ) : null}
    </>
  );
}

interface StartAllProps {
  readonly projectId: string;
  readonly functions: WeddingReadiness["functions"];
  readonly isTheirs: boolean;
}

/** Give every function that has none its checks, once two or more wait; one alone has its own button. */
function StartAll({ projectId, functions, isTheirs }: StartAllProps) {
  const start = useStartReadiness(projectId);
  const change = useSheetChange(() => undefined);
  const without = functions.filter(({ checks }) => checks === null).length;
  if (!isTheirs || without < 2) return null;
  return (
    <Button
      // Gold while there is nothing else to do here: with one list begun, its own next step goes first.
      variant={without === functions.length ? "primary" : "secondary"}
      loading={start.isPending}
      onPress={() =>
        change(start, {}, () => ({ title: "Every function has its checks", tone: "success" }))
      }
      testID="checks-start-all"
    >
      Give all their checks
    </Button>
  );
}

interface ShownProps extends WeddingReadinessPageProps {
  readonly data: WeddingReadiness;
  readonly entry: Entry;
  readonly may: ReadinessPermissions;
  readonly now: Date;
  readonly open: (sheet: ReadinessSheet) => void;
}

/** Whether the function can go live, with the reader's presses for it. */
function Gate({ wedding, data, entry, now, open }: ShownProps) {
  const principal = useWeddingPrincipal()(wedding);
  return (
    <FunctionGate
      entry={entry}
      now={now}
      moves={functionMoves(principal, wedding, entry, now)}
      isGold={goldFunctionId(data.functions, now) === entry.function.id}
      onMove={(verb) => open({ sheet: "move", target: { verb, entry } })}
    />
  );
}

/** What a Super Admin is asked to allow, before any of the functions. */
function Answers({ data, may, now, open }: Pick<ShownProps, "data" | "may" | "now" | "open">) {
  if (!may.canAllow) return null;
  return (
    <ExceptionCards
      asked={askedFor(data.functions)}
      onAnswer={(target) => open({ sheet: "answer", target })}
      now={now}
    />
  );
}

/**
 * The function that shows: its lists, and beside them the way round a check and whether it can go live. On a phone going
 * live comes before the lists once there is nothing left to do for it, and after them until then.
 */
function Shown(props: ShownProps) {
  const { wedding, data, entry, may, now, open } = props;
  const isPhone = !useLayoutAt("lg");
  const asked = may.canAllow ? askedFor(data.functions) : [];
  const toAsk = excusable(entry, may);
  const isWaiting = ["not_started", "in_progress", "blocked"].includes(entry.readiness);
  const gate = entry.checks ? <Gate {...props} /> : null;
  return (
    <PageColumns
      look="close"
      ratio={1.7}
      main={
        <>
          {isPhone && !isWaiting ? gate : null}
          <FunctionChecks projectId={wedding.id} entry={entry} may={may} now={now} open={open} />
        </>
      }
      side={
        isPhone && toAsk.length === 0 ? null : (
          <>
            {isPhone ? null : <Answers {...props} />}
            {/* One ivory card at a time: an answer somebody waits for goes first. */}
            {toAsk.length > 0 && asked.length === 0 ? (
              <AskException onAsk={() => open({ sheet: "ask", target: toAsk })} />
            ) : null}
          </>
        )
      }
      foot={isPhone && !isWaiting ? null : gate}
    />
  );
}

function Functions({
  wedding,
  data,
}: WeddingReadinessPageProps & { readonly data: WeddingReadiness }) {
  const projectId = wedding.id;
  const { functions, people } = data;
  const may = useReadinessPermissions(wedding);
  const isPhone = !useLayoutAt("lg");
  const [open, setOpen] = useState<ReadinessSheet | null>(null);
  const now = new Date();
  // Chosen once, as the page opens: ticking the last check of one must not turn the page to the next.
  const [shownId, setShownId] = useState(() => firstShown(functions, now));
  const entry = functions.find(({ function: fn }) => fn.id === shownId) ?? functions[0];
  if (!entry) return <NoFunctions projectId={projectId} />;
  return (
    <View className="gap-9 lg:gap-12" testID="wedding-readiness">
      {isPhone ? <Answers {...{ data, may, now }} open={setOpen} /> : null}
      <FunctionTiles
        functions={functions}
        shownId={entry.function.id}
        onShow={setShownId}
        now={now}
      />
      <Shown key={entry.function.id} {...{ wedding, data, entry, may, now }} open={setOpen} />
      <Sheets
        projectId={projectId}
        people={people}
        may={may}
        open={open}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

function OpenReadiness({ wedding }: WeddingReadinessPageProps) {
  const { data, isError, error, refetch } = useReadiness(wedding.id);
  const { canWrite } = useReadinessPermissions(wedding);
  const functions = data?.functions ?? [];
  const line = [weddingDays(wedding), readyWords(functions)].filter(Boolean).join(". ");
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="readiness"
        line={line}
        actions={<StartAll projectId={wedding.id} functions={functions} isTheirs={canWrite} />}
      />
      {data ? (
        <Functions wedding={wedding} data={data} />
      ) : isError ? (
        <SectionError
          title="Checks before the functions"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading />
      )}
    </>
  );
}

/**
 * TW-74, what has to be right before a wedding's functions go live (AReady, AC-13.1 to AC-13.3, D-401, D-402): the
 * functions with how far each is, and of the one that shows what still stops it, what is ready, and the way round a
 * check that can't be done in time.
 *
 *   <WeddingReadinessPage wedding={wedding} />
 */
export function WeddingReadinessPage({ wedding }: WeddingReadinessPageProps) {
  const { canOpen } = useReadinessPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenReadiness wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="readiness" />
      {isKnown ? (
        <EmptyState icon="lock" title="The checks aren’t part of your role" />
      ) : (
        <Loading />
      )}
    </>
  );
}
