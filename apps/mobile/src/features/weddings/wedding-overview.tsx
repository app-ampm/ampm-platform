import { use } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, InternalPanel, Stack, Text } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { PageColumns } from "@/components/page-columns";
import { NeedsSignal } from "@/features/day-phone/needs-signal";
import { ClashesPanel } from "@/features/phone-clashes/clashes-panel";
import { WeddingTasks } from "@/features/tasks/wedding-tasks";
import { WaitingOnFamily } from "@/features/wedding-approvals/waiting-part";
import { WithFamilyBand } from "@/features/wedding-approvals/with-family-band";
import { ChangesPanel } from "@/features/wedding-changes/changes-panel";
import { WeddingDays } from "@/features/wedding-functions/wedding-days";
import { WeddingLatePanel } from "@/features/wedding-late/wedding-late-panel";
import { TeamLookContext } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import { stillToSettle, type StillToSettle } from "./still-to-settle";
import { useWeddingPermissions } from "./use-wedding-permissions";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import { WeddingEnquiries } from "./wedding-enquiries";
import { WeddingFacts } from "./wedding-facts";
import { HoldPanel, OnHoldBanner } from "./wedding-hold";
import { WeddingMoney } from "./wedding-money";
import type { WeddingVerb } from "./wedding-moves";
import { WeddingPageTiles } from "./wedding-page-tiles";
import { WeddingStanding } from "./wedding-standing";
import { weddingEditHref, weddingHotelsHref } from "./weddings.format";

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
 * A wedding's first page under its photograph (TW-32, AWedding): where it stands and what can be done about that, the
 * one thing that comes first, the way to its other pages on a phone, what is late, what phones sent that wasn't taken,
 * the large changes somebody has still to look at, its days with how ready each function is, then what waits on the
 * family and what is next to do, beside the money and the facts. Its guests are a list of their own, one press away.
 *
 *   <WeddingOverview wedding={wedding} onMove={setVerb} />
 */
export function WeddingOverview({ wedding, onMove }: WeddingOverviewProps) {
  return (
    <Stack gap={9} className="lg:gap-12">
      <Stack gap={6}>
        <WeddingStanding wedding={wedding} onMove={onMove} />
        <ToSettle wedding={wedding} />
        <OnHoldBanner wedding={wedding} onMove={onMove} />
        <WithFamilyBand wedding={wedding} onMove={onMove} />
      </Stack>
      <OtherPages wedding={wedding} />
      <WeddingLatePanel wedding={wedding} />
      <ClashesPanel wedding={wedding} />
      <ChangesPanel wedding={wedding} />
      <WeddingDays wedding={wedding} />
      <PageColumns
        look="close"
        ratio={1.2}
        main={
          <>
            <WaitingOnFamily wedding={wedding} />
            <WeddingTasks wedding={wedding} />
            <WeddingEnquiries wedding={wedding} />
          </>
        }
        side={
          <>
            <WeddingMoney wedding={wedding} />
            <HoldPanel wedding={wedding} />
            <WeddingFacts wedding={wedding} />
            <Notes wedding={wedding} />
          </>
        }
      />
      <NeedsSignal>
        What is late, the money, the hotel requests and the family’s answers need a signal.
      </NeedsSignal>
    </Stack>
  );
}
