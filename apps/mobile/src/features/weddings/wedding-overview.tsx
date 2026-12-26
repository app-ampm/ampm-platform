import { use } from "react";

import { useStaffAccess } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, Columns, InternalPanel, Stack, Text } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { OpenGuestsButton } from "@/features/guests/open-guests-button";
import { useHeadcountFact } from "@/features/guests/use-headcount-fact";
import { ClashesPanel } from "@/features/phone-clashes/clashes-panel";
import { WeddingTasks } from "@/features/tasks/wedding-tasks";
import { WithFamilyBand } from "@/features/wedding-approvals/with-family-band";
import { WeddingMoney } from "@/features/wedding-budget/wedding-money";
import { ChangesPanel } from "@/features/wedding-changes/changes-panel";
import { WeddingLatePanel } from "@/features/wedding-late/wedding-late-panel";
import { PaidPanel } from "@/features/wedding-payments/paid-panel";
import { WeddingDays } from "@/features/wedding-functions/wedding-days";
import { TeamLookContext } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import { areDatesOpen } from "./dates-open";
import { stillToSettle, type StillToSettle } from "./still-to-settle";
import { useWeddingPermissions } from "./use-wedding-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import { WeddingEnquiries } from "./wedding-enquiries";
import { HoldPanel, OnHoldBanner } from "./wedding-hold";
import type { WeddingVerb } from "./wedding-moves";
import { WeddingPageTiles } from "./wedding-page-tiles";
import { weddingDays, weddingEditHref, weddingHotelsHref } from "./weddings.format";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

/** The way to what is missing: the form for all it holds, then the Hotels tab for the hotel. */
function SettleButton({ wedding, open }: WeddingProps & { readonly open: StillToSettle }) {
  const link = usePageLink();
  const { canEdit } = useWeddingPermissions();
  const { canChoose } = useWeddingPlacesPermissions(wedding);
  if (open.fillIn && canEdit(wedding)) {
    return (
      <Button variant="ink" {...link(weddingEditHref(wedding.id))} testID="wedding-settle">
        {open.fillIn}
      </Button>
    );
  }
  if (!open.needsHotel || !canChoose) return null;
  return (
    <Button variant="ink" {...link(weddingHotelsHref(wedding.id))} testID="wedding-settle-hotel">
      Choose the hotel
    </Button>
  );
}

/** The gold band while the wedding is being set up: what is missing, and the way to fill it in. */
function ToSettle({ wedding }: WeddingProps) {
  const open = stillToSettle(wedding);
  if (!open) return null;
  return (
    <ActionBanner
      icon="list-checks"
      title={open.title}
      action={<SettleButton wedding={wedding} open={open} />}
      testID="wedding-to-settle"
    >
      {open.what}
    </ActionBanner>
  );
}

function guestFact({ guestEstimate, guestEstimateConfirmed }: WeddingProjectStaffView) {
  if (guestEstimate === null) return { value: null };
  return {
    value: String(guestEstimate),
    detail: guestEstimateConfirmed ? "The client confirmed it" : "An estimate",
  };
}

/** The client's page, for someone who may open every client's. */
function OpenClient({ accountId }: { readonly accountId: string }) {
  const link = usePageLink();
  if (!useStaffAccess().can("crm.accounts.read")) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      {...link({ pathname: "/leads/accounts/[accountId]", params: { accountId } })}
      accessibilityLabel="Open the client’s page"
      testID="wedding-client-link"
    >
      Open
    </Button>
  );
}

function Facts({ wedding }: WeddingProps) {
  const headcount = useHeadcountFact(wedding.id);
  const facts: readonly FactRow[] = [
    {
      key: "dates",
      label: "Dates",
      value: weddingDays(wedding),
      detail: areDatesOpen(wedding) ? "Not fixed yet" : undefined,
    },
    { key: "place", label: "Place", value: wedding.destination?.name ?? null },
    { key: "hotel", label: "Hotel", value: wedding.primaryHotel?.name ?? null },
    {
      key: "guests",
      label: "Guests",
      ...guestFact(wedding),
      trailing: <OpenGuestsButton projectId={wedding.id} />,
    },
    ...(headcount ? [headcount] : []),
    { key: "lead", label: "Run by", value: wedding.projectLead.name },
    {
      key: "client",
      label: "Client",
      value: wedding.account.name,
      trailing: <OpenClient accountId={wedding.account.id} />,
    },
    { key: "code", label: "Code", value: wedding.code },
  ];
  return (
    <Panel title="The wedding" testID="wedding-facts">
      <FactRows items={facts} />
    </Panel>
  );
}

/** The team's notes; the server leaves them out for a role that may not read them. */
function Notes({ wedding }: WeddingProps) {
  if (wedding.internalNotes === undefined) return null;
  return (
    <InternalPanel testID="wedding-notes">
      <Text tone={wedding.internalNotes ? undefined : "muted"}>
        {wedding.internalNotes ?? "Nothing written yet."}
      </Text>
    </InternalPanel>
  );
}

export interface WeddingOverviewProps extends WeddingProps {
  /** Asks about a change of where the wedding stands. */
  readonly onMove: (verb: WeddingVerb) => void;
}

/** The way to its other pages on a phone with the team's new menu, which has no room to list them beside it. */
function OtherPages({ wedding }: WeddingProps) {
  const isOnPhone = use(TeamLookContext)?.window.isWide === false;
  return isOnPhone ? <WeddingPageTiles wedding={wedding} /> : null;
}

/**
 * What the wedding page holds today (TW-32, Admin-Wedding): what is still to settle, that it is on hold or
 * what is with the family, the way to its other pages on a phone, what is late, what phones sent that wasn't taken, the
 * large changes somebody has still to look at, its days with their functions, the wedding's facts, what is next to do, its money, its hotel enquiries and
 * the team's notes. Its guests are a list of their own, one press away.
 *
 *   <WeddingOverview wedding={wedding} onMove={setVerb} />
 */
export function WeddingOverview({ wedding, onMove }: WeddingOverviewProps) {
  return (
    <Stack gap={4.5}>
      <ToSettle wedding={wedding} />
      <OnHoldBanner wedding={wedding} onMove={onMove} />
      <WithFamilyBand wedding={wedding} onMove={onMove} />
      <OtherPages wedding={wedding} />
      <WeddingLatePanel wedding={wedding} />
      <ClashesPanel wedding={wedding} />
      <ChangesPanel wedding={wedding} />
      <WeddingDays wedding={wedding} />
      <Columns ratios={[1, 1]} gap={4.5} align="start">
        <Facts wedding={wedding} />
        <Stack gap={4.5}>
          <HoldPanel wedding={wedding} />
          <WeddingTasks wedding={wedding} />
          <WeddingMoney wedding={wedding} />
          <PaidPanel wedding={wedding} />
          <WeddingEnquiries wedding={wedding} />
          <Notes wedding={wedding} />
        </Stack>
      </Columns>
      <NeedsSignal>
        What is late, the money, the hotel enquiries and the family’s answers need a signal.
      </NeedsSignal>
    </Stack>
  );
}
