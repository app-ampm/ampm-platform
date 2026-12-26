import { useState } from "react";

import { useMe, useReadiness, useStartReadiness } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingReadiness } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PartHeading } from "@/features/shown-versions/part-heading";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { AnswerExceptionSheet } from "./answer-exception-sheet";
import { AskExceptionSheet } from "./ask-exception-sheet";
import { CheckSheet } from "./check-sheet";
import { ExceptionCards } from "./exception-cards";
import { FunctionChecks, type ReadinessSheet } from "./function-checks";
import { FunctionMoveSheet } from "./function-move-sheet";
import { functionMoves, goldFunctionId } from "./function-moves";
import { askedFor, readyWords } from "./readiness.format";
import { StuckSheet } from "./stuck-sheet";
import { useReadinessPermissions, type ReadinessPermissions } from "./use-readiness-permissions";

const TITLE = "Checks before the functions";

export interface WeddingReadinessPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const ReadinessLoading = () => (
  <Stack gap={4.5} testID="readiness-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-72 w-full rounded-3xl" />
  </Stack>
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
          <AskExceptionSheet {...at} target={open?.sheet === "ask" ? open.target : null} />
        </>
      ) : null}
      {may.canAllow ? (
        <AnswerExceptionSheet {...at} target={open?.sheet === "answer" ? open.target : null} />
      ) : null}
    </>
  );
}

/** Give every function that has none its checks, once two or more wait; one alone has its own button. */
function useStartAll(
  projectId: string,
  functions: WeddingReadiness["functions"],
  isTheirs: boolean,
) {
  const start = useStartReadiness(projectId);
  const change = useSheetChange(() => undefined);
  const without = functions.filter(({ checks }) => checks === null).length;
  if (!isTheirs || without < 2) return undefined;
  return {
    label: "Give all their checks",
    icon: "list-checks",
    onPress: () => {
      if (start.isPending) return;
      change(start, {}, () => ({ title: "Every function has its checks", tone: "success" }));
    },
    testID: "checks-start-all",
  } as const;
}

function Functions({
  wedding,
  data,
}: WeddingReadinessPageProps & { readonly data: WeddingReadiness }) {
  const projectId = wedding.id;
  const { functions, people } = data;
  const may = useReadinessPermissions(wedding);
  const [open, setOpen] = useState<ReadinessSheet | null>(null);
  const add = useStartAll(projectId, functions, may.canWrite);
  const now = new Date();
  const principal = useWeddingPrincipal()(wedding);
  const gold = goldFunctionId(functions, now);
  const on = { projectId, may, now, open: setOpen };
  return (
    <Stack gap={4.5} testID="wedding-readiness">
      <PartHeading
        title={TITLE}
        standing={readyWords(functions)}
        add={add && { ...add, isQuiet: gold !== null }}
      />
      {may.canAllow ? (
        <ExceptionCards
          asked={askedFor(functions)}
          onAnswer={(target) => setOpen({ sheet: "answer", target })}
          now={now}
        />
      ) : null}
      {functions.map((entry) => (
        <FunctionChecks
          key={entry.function.id}
          entry={entry}
          moves={functionMoves(principal, wedding, entry, now)}
          isGold={entry.function.id === gold}
          {...on}
        />
      ))}
      <Sheets
        projectId={projectId}
        people={people}
        may={may}
        open={open}
        onClose={() => setOpen(null)}
      />
    </Stack>
  );
}

function OpenReadiness({ wedding }: WeddingReadinessPageProps) {
  const { data, isError, error, refetch } = useReadiness(wedding.id);
  if (!data) {
    if (!isError) return <ReadinessLoading />;
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  if (data.functions.length === 0) return <NoFunctions projectId={wedding.id} />;
  return <Functions wedding={wedding} data={data} />;
}

/**
 * TW-74, what has to be right before a wedding's functions go live, function by function (AC-13.1 to AC-13.3, D-401,
 * D-402): the checks still open, whose they are and by when, and what a Super Admin is asked to allow.
 *
 *   <WeddingReadinessPage wedding={wedding} />
 */
export function WeddingReadinessPage({ wedding }: WeddingReadinessPageProps) {
  const { canOpen } = useReadinessPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <ReadinessLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="The checks aren’t part of your role" />;
  return <OpenReadiness wedding={wedding} />;
}
