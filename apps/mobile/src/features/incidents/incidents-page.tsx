import { useState } from "react";
import { View } from "react-native";

import { useIncidents, useMe } from "@ampm/api-client";
import {
  incidentsInOrder,
  type Incident,
  type WeddingIncidents,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useMinute } from "@/features/inbox/use-minute";
import { DayButton } from "@/features/wedding-day/day-button";
import { useChosen } from "@/features/wedding-day/use-chosen";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { FixedSheet } from "./fixed-sheet";
import { GiveSheet } from "./give-sheet";
import type { IncidentAsk } from "./incident-actions";
import { FixedIncidents, OpenIncidents } from "./incident-lists";
import { openCount, openLine } from "./incidents.format";
import { OpenIncident } from "./open-incident";
import { ReportSheet } from "./report-sheet";
import { SaidSheet } from "./said-sheet";
import { useIncidentPermissions, type IncidentPermissions } from "./use-incident-permissions";
import { WordsSheet } from "./words-sheet";

export interface IncidentsPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const IncidentsLoading = () => (
  <Stack gap={4.5} testID="incidents-loading">
    <Skeleton className="h-36 w-full" />
    <Skeleton className="h-96 w-full" />
  </Stack>
);

type OpenSheet =
  { readonly ask: "report" } | { readonly ask: IncidentAsk | "done"; readonly incident: Incident };

interface AllProps extends IncidentsPageProps {
  readonly all: WeddingIncidents;
  readonly may: IncidentPermissions;
}

interface SheetsProps extends AllProps {
  readonly open: OpenSheet | null;
  readonly onClose: () => void;
}

/** One sheet at a time, each for what its button asks. */
function IncidentSheets({ wedding, all, may, open, onClose }: SheetsProps) {
  const { functions } = all;
  const about = (...asks: readonly OpenSheet["ask"][]): Incident | null =>
    open && open.ask !== "report" && asks.includes(open.ask) ? open.incident : null;
  const words = open && (open.ask === "fixed" || open.ask === "up");
  const shared = { projectId: wedding.id, onClose };
  return (
    <>
      <ReportSheet {...shared} all={all} isOpen={open?.ask === "report"} />
      <WordsSheet {...shared} target={words ? { kind: open.ask, incident: open.incident } : null} />
      <GiveSheet {...shared} all={all} canGive={may.canRun} target={about("give")} />
      <SaidSheet {...shared} functions={functions} target={about("said")} />
      <FixedSheet {...shared} functions={functions} may={may.may} target={about("done")} />
    </>
  );
}

const NothingYet = () => (
  <EmptyState
    icon="shield-check"
    title="Nothing has gone wrong"
    description="Whoever sees something that needs fixing reports it here, and whoever runs the wedding hears of it."
    testID="incidents-none"
  />
);

interface ReportHeadProps extends IncidentsPageProps {
  readonly line?: string | undefined;
  /** Left out for whoever may not. */
  readonly onReport?: (() => void) | undefined;
  /** Something on the page is still to fix, which goes before another report. */
  readonly isQuiet?: boolean | undefined;
}

function ReportHead({ wedding, line, onReport, isQuiet = false }: ReportHeadProps) {
  return (
    <WeddingHead
      wedding={wedding}
      section="incidents"
      line={line}
      actions={
        onReport ? (
          <DayButton
            variant={isQuiet ? "secondary" : "primary"}
            onPress={onReport}
            testID="incident-report"
          >
            Report an incident
          </DayButton>
        ) : undefined
      }
    />
  );
}

interface ListProps extends AllProps {
  readonly onOpen: (sheet: OpenSheet) => void;
}

/** What is open and what was fixed, beside the worst that is open, or the one chosen. */
function IncidentList({ wedding, all, may, onOpen }: ListProps) {
  const { chosenId, choose, panel, isBeside } = useChosen();
  const now = useMinute();
  const { incidents, functions, seniors } = all;
  const { open, fixed } = incidentsInOrder(incidents);
  const chosen = open.find(({ id }) => id === chosenId) ?? open[0];
  const shown = { functions, now };
  const fixedOnes = (
    <FixedIncidents
      {...shown}
      incidents={fixed}
      onOpen={(incident) => onOpen({ ask: "done", incident })}
    />
  );
  return (
    <PageColumns
      look="close"
      ratio={1.25}
      main={
        <>
          <OpenIncidents {...shown} incidents={open} onOpen={({ id }) => choose(id)} />
          {isBeside || !chosen ? fixedOnes : null}
        </>
      }
      side={
        chosen ? (
          <View ref={panel}>
            <OpenIncident
              {...{ projectId: wedding.id, seniors, may }}
              {...shown}
              incident={chosen}
              onAsk={(ask) => onOpen({ ask, incident: chosen })}
            />
          </View>
        ) : null
      }
      // What is still to fix goes before what was fixed.
      foot={isBeside || !chosen ? null : fixedOnes}
    />
  );
}

function AllIncidents(props: AllProps) {
  const { wedding, all, may } = props;
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const report = may.canReport ? () => setOpen({ ask: "report" }) : undefined;
  const waiting = incidentsInOrder(all.incidents).open;
  const line = [openCount(waiting.length), openLine(waiting)].filter(Boolean).join(". ");
  const isAny = all.incidents.length > 0;
  return (
    <>
      <ReportHead
        wedding={wedding}
        line={isAny ? line : undefined}
        onReport={report}
        isQuiet={waiting.length > 0}
      />
      {isAny ? <IncidentList {...props} onOpen={setOpen} /> : <NothingYet />}
      <IncidentSheets {...props} open={open} onClose={() => setOpen(null)} />
    </>
  );
}

function ReadIncidents({ wedding, may }: Omit<AllProps, "all">) {
  const { data, isError, error, refetch } = useIncidents(wedding.id);
  if (data) return <AllIncidents {...{ wedding, may }} all={data} />;
  return (
    <>
      <ReportHead wedding={wedding} />
      {isError ? (
        <SectionError title="What went wrong" error={error} onRetry={() => void refetch()} />
      ) : (
        <IncidentsLoading />
      )}
    </>
  );
}

/**
 * TW-75, what goes wrong at a wedding (AProblems, D-411): what is open and what was fixed, and beside them the worst one
 * that is open with who has it and what was done so far. Whoever is on the wedding reports one in a few presses.
 *
 *   <IncidentsPage wedding={wedding} />
 */
export function IncidentsPage({ wedding }: IncidentsPageProps) {
  const may = useIncidentPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (may.canOpen) return <ReadIncidents wedding={wedding} may={may} />;
  return (
    <>
      <ReportHead wedding={wedding} />
      {isKnown ? (
        <EmptyState icon="lock" title="Incidents aren’t part of your role" />
      ) : (
        <IncidentsLoading />
      )}
    </>
  );
}
