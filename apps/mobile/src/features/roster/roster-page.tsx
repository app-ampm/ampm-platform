import { useState } from "react";

import { useMe, useRoster, useRosterLink } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingRoster } from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";
import { useMinute } from "@/features/inbox/use-minute";
import { PartHeading } from "@/features/shown-versions/part-heading";

import { MyDuty } from "./my-duty";
import { OwnShifts } from "./own-shifts";
import type { ShiftTarget } from "./roster-form";
import { RosterNotes } from "./roster-notes";
import { RosterShiftSheet } from "./roster-shift-sheet";
import { RosterTable } from "./roster-table";
import { nextFunction, rosterLine, sendWords } from "./roster.format";
import { SendTimesSheet } from "./send-times-sheet";
import { useRosterPermissions } from "./use-roster-permissions";

const TITLE = "Staff roster";

export interface RosterPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const RosterLoading = () => (
  <Stack gap={4.5} testID="roster-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-96 w-full rounded-3xl" />
  </Stack>
);

/** The roster on paper: a file made for each press, opened in a new tab. */
function PrintButton({ projectId }: { readonly projectId: string }) {
  const link = useRosterLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="secondary"
      icon="printer"
      loading={link.isPending}
      onPress={open}
      testID="roster-print"
    >
      Print
    </Button>
  );
}

interface WholeProps {
  readonly projectId: string;
  readonly roster: WeddingRoster;
  readonly canWrite: boolean;
}

type OpenSheet =
  { readonly sheet: "shift"; readonly target: ShiftTarget } | { readonly sheet: "send" };

/** Nobody is on it yet. */
function Nobody({ onAdd }: { readonly onAdd: (() => void) | undefined }) {
  return (
    <EmptyState
      icon="users"
      title="Nobody is on the roster yet"
      description="Say who of the team is where, and from when to when. They hear of it once you send everyone their times."
      action={onAdd && { label: "Add someone", onPress: onAdd }}
      testID="roster-none"
    />
  );
}

/** All of it, for whoever writes it. */
function WholeRoster({ projectId, roster, canWrite }: WholeProps) {
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { functions, shifts } = roster;
  const show = (target: ShiftTarget): void => setOpen({ sheet: "shift", target });
  const add = (): void => show({ shift: "new", function: nextFunction(functions, new Date()) });
  const onOpen = canWrite ? show : undefined;
  const send = {
    label: "Send everyone their times",
    icon: "send",
    onPress: () => setOpen({ sheet: "send" }),
    testID: "roster-to-everyone",
  } as const;
  const hasPaper = rosterLine(shifts) !== undefined;
  const close = (): void => setOpen(null);
  return (
    <Stack gap={4.5} testID="wedding-roster">
      <PartHeading
        title={TITLE}
        standing={rosterLine(shifts)}
        add={canWrite && sendWords(shifts) !== null ? send : undefined}
        beside={hasPaper ? <PrintButton projectId={projectId} /> : null}
      />
      <RosterNotes {...{ projectId, roster, onOpen }} />
      {shifts.length > 0 ? (
        <RosterTable {...{ roster, onOpen, onAdd: add }} />
      ) : (
        <Nobody onAdd={canWrite ? add : undefined} />
      )}
      {canWrite ? (
        <>
          <RosterShiftSheet
            {...{ projectId, roster, onClose: close }}
            target={open?.sheet === "shift" ? open.target : null}
          />
          <SendTimesSheet
            {...{ projectId, shifts }}
            isOpen={open?.sheet === "send"}
            onClose={close}
          />
        </>
      ) : null}
    </Stack>
  );
}

function OwnRoster({ projectId, roster }: Pick<WholeProps, "projectId" | "roster">) {
  const { shifts, functions } = roster;
  const now = useMinute();
  return (
    <Stack gap={4.5} testID="wedding-roster">
      <PartHeading title={TITLE} />
      <MyDuty {...{ projectId, shifts, functions, now }} />
      <OwnShifts roster={roster} />
    </Stack>
  );
}

function OpenRoster({ wedding }: RosterPageProps) {
  const { data, isError, error, refetch } = useRoster(wedding.id);
  const { readsAll, canWrite } = useRosterPermissions(wedding);
  if (!data) {
    if (!isError) return <RosterLoading />;
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  if (!readsAll) return <OwnRoster projectId={wedding.id} roster={data} />;
  return <WholeRoster projectId={wedding.id} roster={data} canWrite={canWrite} />;
}

/**
 * TW-72, who of AMPM's is where at a wedding (Admin-Roster, D-409, D-410): people against functions for whoever writes it,
 * and for everybody else on the wedding their own times.
 *
 *   <RosterPage wedding={wedding} />
 */
export function RosterPage({ wedding }: RosterPageProps) {
  const { canOpen } = useRosterPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <RosterLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="The roster isn’t part of your role" />;
  return <OpenRoster wedding={wedding} />;
}
