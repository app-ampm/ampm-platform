import { useState } from "react";
import { View } from "react-native";

import { useMe, useRoster, useRosterLink } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingRoster } from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";
import { useMinute } from "@/features/inbox/use-minute";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays } from "@/features/weddings/weddings.format";

import { MyDuty } from "./my-duty";
import { OwnShifts } from "./own-shifts";
import { RosterDay, RosterFunctions, useShownFunction } from "./roster-day";
import type { ShiftTarget } from "./roster-form";
import { RosterNote, RosterNotes } from "./roster-notes";
import { RosterShiftSheet } from "./roster-shift-sheet";
import { rosterLine, sendWords } from "./roster.format";
import { SendTimesSheet } from "./send-times-sheet";
import { useRosterPermissions } from "./use-roster-permissions";

export interface RosterPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const RosterLoading = () => (
  <View className="gap-6" testID="roster-loading">
    <Skeleton className="h-11 w-3/5 rounded-md" />
    <Skeleton className="h-96 w-full rounded-md" />
  </View>
);

/** The roster on paper: a file made for each press, opened in a new tab. */
function PrintButton({ projectId }: { readonly projectId: string }) {
  const link = useRosterLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="link"
      className="min-w-touch"
      loading={link.isPending}
      onPress={open}
      testID="roster-print"
    >
      Print
    </Button>
  );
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

interface HeadProps extends RosterPageProps {
  readonly roster: WeddingRoster;
  /** Left out for whoever only reads. */
  readonly onAdd: (() => void) | undefined;
  readonly onSend: () => void;
}

/** The page's top: how many are on it for how long, and what whoever writes it does with it. */
function RosterHead({ wedding, roster: { shifts }, onAdd, onSend }: HeadProps) {
  const said = rosterLine(shifts);
  return (
    <WeddingHead
      wedding={wedding}
      section="roster"
      line={[weddingDays(wedding), said].filter(Boolean).join(". ")}
      actions={
        <>
          {said ? <PrintButton projectId={wedding.id} /> : null}
          {onAdd && shifts.length > 0 ? (
            <Button variant="secondary" onPress={onAdd} testID="roster-add">
              Add a shift
            </Button>
          ) : null}
          {onAdd && sendWords(shifts) !== null ? (
            <Button onPress={onSend} testID="roster-to-everyone">
              Send everyone their times
            </Button>
          ) : null}
        </>
      }
    />
  );
}

interface SheetsProps {
  readonly projectId: string;
  readonly roster: WeddingRoster;
  readonly open: OpenSheet | null;
  readonly onClose: () => void;
}

function Sheets({ open, ...at }: SheetsProps) {
  const target = open?.sheet === "shift" ? open.target : null;
  const { projectId, roster, onClose } = at;
  return (
    <>
      <RosterShiftSheet {...at} target={target} />
      <SendTimesSheet
        {...{ projectId, onClose }}
        shifts={roster.shifts}
        isOpen={open?.sheet === "send"}
      />
    </>
  );
}

interface WholeProps extends RosterPageProps {
  readonly roster: WeddingRoster;
  readonly canWrite: boolean;
}

/** All of it, for whoever writes it. */
function WholeRoster({ wedding, roster, canWrite }: WholeProps) {
  const projectId = wedding.id;
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { fn, onShow } = useShownFunction(roster, new Date());
  const show = (target: ShiftTarget): void => setOpen({ sheet: "shift", target });
  const add = canWrite ? () => show({ shift: "new", function: fn }) : undefined;
  const onOpen = canWrite ? show : undefined;
  return (
    <>
      <RosterHead {...{ wedding, roster }} onAdd={add} onSend={() => setOpen({ sheet: "send" })} />
      <View className="gap-6" testID="wedding-roster">
        {roster.shifts.length > 0 ? (
          <>
            <RosterFunctions {...{ roster, fn, onShow }} />
            <PageColumns
              look="close"
              ratio={2.6}
              at="xl"
              main={<RosterDay {...{ roster, fn, onOpen }} />}
              side={<RosterNotes {...{ projectId, roster, onOpen }} />}
              foot={<RosterNote roster={roster} />}
            />
          </>
        ) : (
          <Nobody onAdd={add} />
        )}
      </View>
      {canWrite ? <Sheets {...{ projectId, roster, open }} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function OwnRoster({ wedding, roster }: Pick<WholeProps, "wedding" | "roster">) {
  const { shifts, functions } = roster;
  const now = useMinute();
  return (
    <>
      <WeddingHead wedding={wedding} section="roster" />
      <View className="gap-9" testID="wedding-roster">
        <MyDuty projectId={wedding.id} {...{ shifts, functions, now }} isMain />
        <OwnShifts roster={roster} />
      </View>
    </>
  );
}

function OpenRoster({ wedding }: RosterPageProps) {
  const { data, isError, error, refetch } = useRoster(wedding.id);
  const { readsAll, canWrite } = useRosterPermissions(wedding);
  if (!data) {
    return (
      <>
        <WeddingHead wedding={wedding} section="roster" />
        {isError ? (
          <SectionError title="Staff roster" error={error} onRetry={() => void refetch()} />
        ) : (
          <RosterLoading />
        )}
      </>
    );
  }
  if (!readsAll) return <OwnRoster wedding={wedding} roster={data} />;
  return <WholeRoster wedding={wedding} roster={data} canWrite={canWrite} />;
}

/**
 * TW-72, who of AMPM's is where at a wedding (ARoster, D-409, D-410), a function at a time for whoever writes it, and for
 * everybody else on the wedding their own times.
 *
 *   <RosterPage wedding={wedding} />
 */
export function RosterPage({ wedding }: RosterPageProps) {
  const { canOpen } = useRosterPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenRoster wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="roster" />
      {isKnown ? (
        <EmptyState icon="lock" title="The roster isn’t part of your role" />
      ) : (
        <RosterLoading />
      )}
    </>
  );
}
