import { use, useState, type ReactNode } from "react";

import { useWedding } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  PhotoPlaceholder,
  QueryErrorState,
  Row,
  sceneFor,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";
import { WeddingApprovals } from "@/features/wedding-approvals/wedding-approvals";
import { WeddingBudget } from "@/features/wedding-budget/wedding-budget";
import { WeddingContracts } from "@/features/wedding-contracts/wedding-contracts";
import { WeddingDesigns } from "@/features/wedding-designs/wedding-designs";
import { WeddingFiles } from "@/features/wedding-files/wedding-files";
import { WeddingFunctions } from "@/features/wedding-functions/wedding-functions";
import { WeddingInvitations } from "@/features/wedding-invitations/wedding-invitations";
import { WeddingMenus } from "@/features/wedding-menus/wedding-menus";
import { WeddingPayments } from "@/features/wedding-payments/wedding-payments";
import { ClosingPage } from "@/features/closing/closing-page";
import { IncidentsPage } from "@/features/incidents/incidents-page";
import { LostPropertyPage } from "@/features/lost-property/lost-property-page";
import { RosterPage } from "@/features/roster/roster-page";
import { CheckInPage } from "@/features/check-ins/check-in-page";
import { DayConsolePage } from "@/features/day-console/day-console-page";
import { RunOfShowPage } from "@/features/run-of-show/run-of-show-page";
import { WeddingProductionPage } from "@/features/wedding-production/wedding-production-page";
import { WeddingReadinessPage } from "@/features/wedding-readiness/wedding-readiness-page";
import { WeddingRequests } from "@/features/wedding-requests/wedding-requests";
import { WeddingRooms } from "@/features/wedding-rooms/wedding-rooms";
import { WeddingVendors } from "@/features/wedding-vendors/wedding-vendors";
import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useIsMeKnown } from "@/navigation/use-is-new-look";
import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { underName, WeddingChip, WideWeddingFrame } from "./wedding-frame";
import { WeddingMoveButtons } from "./wedding-move-buttons";
import { WeddingMoveSheet } from "./wedding-move-sheet";
import type { WeddingVerb } from "./wedding-moves";
import { WeddingOverview } from "./wedding-overview";
import { WeddingPeople } from "./wedding-people";
import type { WeddingSection } from "./wedding-here";
import { WeddingPlaces } from "./wedding-places";
import { WeddingTabs } from "./wedding-tabs";
import { WEDDING_NOT_FOUND, weddingEditHref, weddingHref } from "./weddings.format";

const BACK_LABEL = "Back to weddings";
/** Where the drawing is held as it is cropped: a little above its middle, on the towers. */
const EYE_LINE = { left: "50%", top: "42%" } as const;

interface WeddingPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly section: WeddingSection;
  readonly tabBar: ReactNode;
  readonly onMove: (verb: WeddingVerb) => void;
}

/** What the open page holds. */
function WeddingBody({ wedding, section, onMove }: Omit<WeddingPageProps, "tabBar">) {
  if (section === "people") return <WeddingPeople wedding={wedding} />;
  if (section === "functions") return <WeddingFunctions wedding={wedding} />;
  if (section === "designs") return <WeddingDesigns wedding={wedding} />;
  if (section === "vendors") return <WeddingVendors wedding={wedding} />;
  if (section === "budget") return <WeddingBudget wedding={wedding} />;
  if (section === "invitations") return <WeddingInvitations wedding={wedding} />;
  if (section === "menus") return <WeddingMenus wedding={wedding} />;
  if (section === "contracts") return <WeddingContracts wedding={wedding} />;
  if (section === "payments") return <WeddingPayments wedding={wedding} />;
  if (section === "requests") return <WeddingRequests wedding={wedding} />;
  if (section === "approvals") return <WeddingApprovals wedding={wedding} onMove={onMove} />;
  if (section === "files") return <WeddingFiles wedding={wedding} />;
  if (section === "hotels") return <WeddingPlaces wedding={wedding} />;
  if (section === "rooms") return <WeddingRooms wedding={wedding} />;
  if (section === "today") return <DayConsolePage wedding={wedding} />;
  if (section === "run-of-show") return <RunOfShowPage wedding={wedding} />;
  if (section === "check-in") return <CheckInPage wedding={wedding} />;
  if (section === "roster") return <RosterPage wedding={wedding} />;
  if (section === "incidents") return <IncidentsPage wedding={wedding} />;
  if (section === "lost-and-found") return <LostPropertyPage wedding={wedding} />;
  if (section === "production") return <WeddingProductionPage wedding={wedding} />;
  if (section === "readiness") return <WeddingReadinessPage wedding={wedding} />;
  if (section === "closing") return <ClosingPage wedding={wedding} onMove={onMove} />;
  return <WeddingOverview wedding={wedding} onMove={onMove} />;
}

function EditButton({
  wedding,
  look,
}: {
  wedding: WeddingProjectStaffView;
  look: "wide" | "round";
}) {
  const link = usePageLink();
  const { canEdit } = useWeddingPermissions();
  if (wedding.status === "closed" || !canEdit(wedding)) return null;
  const isRound = look === "round";
  return (
    <Button
      variant={isRound ? "paper" : "night"}
      size={isRound ? "sm" : "md"}
      icon="edit"
      {...link(weddingEditHref(wedding.id))}
      accessibilityLabel="Edit the wedding"
      testID="wedding-edit"
    >
      {isRound ? undefined : "Edit"}
    </Button>
  );
}

/** Whose it is, how far off, where it stands and what can be done about that, on a phone's sheet. */
function PhoneHeading({ wedding, onMove }: Omit<WeddingPageProps, "tabBar" | "section">) {
  return (
    <Stack gap={2}>
      <Text variant="title" accessibilityRole="header">
        {wedding.name}
      </Text>
      <Text tone="muted">{underName(wedding)}</Text>
      <Row>
        <WeddingChip wedding={wedding} />
      </Row>
      <WeddingMoveButtons wedding={wedding} onMove={onMove} size="sm" />
    </Stack>
  );
}

/** Another of the wedding's pages on a phone with the team's new menu, which has them all in the row over it. */
function PhonePart({ wedding, section, tabBar, onMove }: WeddingPageProps) {
  const back = useBackTo(weddingHref(wedding.id));
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title={wedding.name}
          onBack={back}
          backLabel="Back to the wedding"
          badge={<WeddingChip wedding={wedding} />}
        />
      }
      testID="wedding"
    >
      <WeddingBody wedding={wedding} section={section} onMove={onMove} />
    </Screen>
  );
}

/**
 * A phone opens on the drawing of the place, with the words on a sheet over its foot (Team-Wedding). The old menu's
 * tabs are on every page of it; the new one has the other pages as tiles, among what the Overview holds.
 */
function PhonePicture({ wedding, section, tabBar, onMove }: WeddingPageProps) {
  const hasTabs = use(TeamLookContext) === null;
  const back = useBackTo("/weddings");
  return (
    <PicturePage
      sheet="night"
      tabBar={tabBar}
      picture={
        <PhotoPlaceholder
          scene={sceneFor(wedding.destination?.name)}
          position={EYE_LINE}
          className="absolute inset-0"
        />
      }
      controls={
        <Row justify="between">
          <Button
            variant="paper"
            size="sm"
            icon="arrow-left"
            accessibilityLabel={BACK_LABEL}
            onPress={back}
          />
          <EditButton wedding={wedding} look="round" />
        </Row>
      }
      testID="wedding"
    >
      <PhoneHeading wedding={wedding} onMove={onMove} />
      {hasTabs ? <WeddingTabs wedding={wedding} section={section} /> : null}
      <WeddingBody wedding={wedding} section={section} onMove={onMove} />
    </PicturePage>
  );
}

function PhoneWedding(props: WeddingPageProps) {
  const isPart = use(TeamLookContext) !== null && props.section !== "overview";
  return isPart ? <PhonePart {...props} /> : <PhonePicture {...props} />;
}

function WideWedding({ wedding, section, tabBar, onMove }: WeddingPageProps) {
  const back = useBackTo("/weddings");
  return (
    <WideWeddingFrame
      wedding={wedding}
      section={section}
      tabBar={tabBar}
      onBack={back}
      backLabel={BACK_LABEL}
      actions={
        <>
          <WeddingMoveButtons wedding={wedding} onMove={onMove} />
          <EditButton wedding={wedding} look="wide" />
        </>
      }
      testID="wedding"
    >
      <WeddingBody wedding={wedding} section={section} onMove={onMove} />
    </WideWeddingFrame>
  );
}

function WeddingLoading() {
  return (
    <Stack gap={4.5} testID="wedding-loading">
      <Skeleton className="h-24 w-full rounded-3xl" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </Stack>
  );
}

export interface WeddingScreenProps {
  readonly projectId: string;
  /** The page of it this is: Overview unless it says otherwise. */
  readonly section?: WeddingSection | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-32, one wedding (Admin-Wedding, Team-Wedding): whose it is, when and where, how far off it is and
 * where it stands, with what can be done about that (D-307), then its parts, a page each: what is known of it,
 * its functions (TW-34), its designs (TW-40), its vendors (TW-38), its budget (TW-36), its invitations (TW-41),
 * its menus (TW-35), its contracts (D-324), its payments (TW-82), what the family asks (TW-42) and is asked to decide
 * (TW-43), its files (TW-44), the people on it, where it happens (TW-33) and what has to be right before a function (TW-74). One
 * that is not this person's, or that does not exist, reads the same.
 *
 *   <WeddingScreen projectId={projectId} tabBar={<AppTabBar />} />
 */
export function WeddingScreen({ projectId, section = "overview", tabBar }: WeddingScreenProps) {
  const wedding = useWedding(projectId);
  // How the page is laid out depends on who is signed in, so it waits for both.
  const isKnown = useIsMeKnown();
  const back = useBackTo("/weddings");
  const goToSignIn = useGoToSignIn();
  const isWide = useLayoutAt("md");
  // Asked here, over either page, so turning a phone on its side keeps what is typed.
  const [verb, setVerb] = useState<WeddingVerb | null>(null);
  if (wedding.data && isKnown) {
    const Page = isWide ? WideWedding : PhoneWedding;
    return (
      <>
        <Page wedding={wedding.data} section={section} tabBar={tabBar} onMove={setVerb} />
        <WeddingMoveSheet wedding={wedding.data} verb={verb} onClose={() => setVerb(null)} />
      </>
    );
  }
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Wedding" onBack={back} backLabel={BACK_LABEL} />}
    >
      {wedding.isError ? (
        <QueryErrorState
          error={wedding.error}
          onRetry={() => void wedding.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this wedding" }}
          notFound={WEDDING_NOT_FOUND}
        />
      ) : (
        <WeddingLoading />
      )}
    </Screen>
  );
}
