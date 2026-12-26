import { useState } from "react";

import { useIncidents, useMe } from "@ampm/api-client";
import {
  incidentsInOrder,
  type Incident,
  type WeddingIncidents,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PartHeading } from "@/features/shown-versions/part-heading";

import { FixedIncidents } from "./fixed-incidents";
import { FixedSheet } from "./fixed-sheet";
import { GiveSheet } from "./give-sheet";
import type { IncidentAsk } from "./incident-actions";
import { openLine, openTitle } from "./incidents.format";
import { OpenIncident } from "./open-incident";
import { OtherIncidents } from "./other-incidents";
import { ReportSheet } from "./report-sheet";
import { SaidSheet } from "./said-sheet";
import { useIncidentPermissions, type IncidentPermissions } from "./use-incident-permissions";
import { WordsSheet } from "./words-sheet";

export interface IncidentsPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const IncidentsLoading = () => (
  <Stack gap={4.5} testID="incidents-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-80 w-full rounded-3xl" />
  </Stack>
);

type OpenSheet =
  { readonly ask: "report" } | { readonly ask: IncidentAsk | "done"; readonly incident: Incident };

interface AllProps {
  readonly projectId: string;
  readonly all: WeddingIncidents;
  readonly may: IncidentPermissions;
}

interface SheetsProps extends AllProps {
  readonly open: OpenSheet | null;
  readonly onClose: () => void;
}

/** One sheet at a time, each for what its button asks. */
function IncidentSheets({ projectId, all, may, open, onClose }: SheetsProps) {
  const { functions } = all;
  const about = (...asks: readonly OpenSheet["ask"][]): Incident | null =>
    open && open.ask !== "report" && asks.includes(open.ask) ? open.incident : null;
  const words = open && (open.ask === "fixed" || open.ask === "note" || open.ask === "up");
  const shared = { projectId, onClose };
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

const NothingYet = ({ onReport }: { readonly onReport: (() => void) | undefined }) => (
  <EmptyState
    icon="shield-check"
    title="Nothing has gone wrong"
    description="Whoever sees something that needs fixing reports it here, and whoever runs the wedding hears of it."
    action={onReport && { label: "Report an incident", onPress: onReport }}
    testID="incidents-none"
  />
);

interface ListProps extends AllProps {
  readonly onOpen: (sheet: OpenSheet) => void;
}

/** The worst that is open, or the one chosen, over the others and what was fixed. */
function IncidentList({ projectId, all, may, onOpen }: ListProps) {
  const [chosenId, setChosen] = useState<string | null>(null);
  const { incidents, functions, seniors } = all;
  const { open, fixed } = incidentsInOrder(incidents);
  const chosen = open.find(({ id }) => id === chosenId) ?? open[0];
  const report = () => onOpen({ ask: "report" });
  const add = { label: "Report an incident", onPress: report, testID: "incident-report" };
  return (
    <>
      <PartHeading
        title={openTitle(open.length)}
        standing={openLine(open)}
        add={may.canReport ? add : undefined}
      />
      {chosen ? (
        <OpenIncident
          {...{ projectId, functions, seniors, may }}
          incident={chosen}
          onAsk={(ask) => onOpen({ ask, incident: chosen })}
        />
      ) : null}
      <OtherIncidents
        functions={functions}
        incidents={open.filter(({ id }) => id !== chosen?.id)}
        onOpen={setChosen}
      />
      <FixedIncidents
        functions={functions}
        incidents={fixed}
        onOpen={(incident) => onOpen({ ask: "done", incident })}
      />
    </>
  );
}

function AllIncidents(props: AllProps) {
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const report = props.may.canReport ? () => setOpen({ ask: "report" }) : undefined;
  return (
    <>
      {props.all.incidents.length > 0 ? (
        <IncidentList {...props} onOpen={setOpen} />
      ) : (
        <>
          <PartHeading title="Incidents" />
          <NothingYet onReport={report} />
        </>
      )}
      <IncidentSheets {...props} open={open} onClose={() => setOpen(null)} />
    </>
  );
}

/**
 * TW-75, what goes wrong at a wedding (Admin-Incidents, Team-Incident, D-411): the worst one that is open with who has it
 * and what was done so far, the others, and what was fixed. Whoever is on the wedding reports one in a few presses.
 *
 *   <IncidentsPage wedding={wedding} />
 */
export function IncidentsPage({ wedding }: IncidentsPageProps) {
  const may = useIncidentPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <IncidentsLoading />;
  if (!may.canOpen) return <EmptyState icon="lock" title="Incidents aren’t part of your role" />;
  return <OpenIncidents projectId={wedding.id} may={may} />;
}

function OpenIncidents({ projectId, may }: Omit<AllProps, "all">) {
  const { data, isError, error, refetch } = useIncidents(projectId);
  if (!data) {
    if (!isError) return <IncidentsLoading />;
    return <SectionError title="Incidents" error={error} onRetry={() => void refetch()} />;
  }
  return (
    <Stack gap={4.5} testID="wedding-incidents">
      <AllIncidents {...{ projectId, may }} all={data} />
    </Stack>
  );
}
