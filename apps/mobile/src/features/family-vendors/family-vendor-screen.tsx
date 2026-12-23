import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useWeddingOfVendor } from "@ampm/api-client";
import {
  Callout,
  Columns,
  EmptyState,
  Row,
  Screen,
  ScreenHeader,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { familyVendorsHref } from "../own-weddings/own-wedding.format";
import { useWeddingStops } from "../own-weddings/use-wedding-stops";
import { WeddingStopNote } from "../own-weddings/wedding-stop-note";
import { EarlierPrices } from "./earlier-prices";
import { answerLine, standingChip, VENDOR_NOT_HERE, workLine } from "./family-vendors.format";
import type { Offer } from "./family-works";
import { useFamilyWorks } from "./use-family-works";
import { VendorAbout } from "./vendor-about";
import { VendorPrice } from "./vendor-price";
import { VendorRing } from "./vendor-ring";
import { VendorTalk } from "./vendor-talk";
import { VendorWork } from "./vendor-work";
import { VendorsLoading } from "./vendors-loading";

interface VendorOf {
  readonly projectId: string;
  readonly offer: Offer;
}

/** They chose somebody else for the same work, though this one can still be answered. */
function OtherChosen({ name }: { readonly name: string | undefined }) {
  if (name === undefined) return null;
  return (
    <Callout kind="info" title={`You chose ${name} for this`} testID="vendor-other-chosen">
      A yes here would be for both. Write to us if you’d like to change.
    </Callout>
  );
}

/** What they said of the vendor, and why where they wrote it. */
function TheirAnswer({ offer: { option } }: Pick<VendorOf, "offer">) {
  const line = answerLine(option, useReaderId(), new Date());
  if (!line) return null;
  const comment = option.answer?.comment;
  return (
    <Text tone="muted" testID="vendor-answer">
      {comment ? `${line} “${comment}”` : line}
    </Text>
  );
}

/** On a phone the answer comes before the pictures; at a desk it stands beside them. */
function VendorBody({ projectId, offer }: VendorOf) {
  const { isWide } = useWindowClass();
  const { option } = offer;
  const about = (
    <>
      <VendorAbout option={option} />
      <VendorRing option={option} />
    </>
  );
  const work = <VendorWork projectId={projectId} optionId={option.id} name={option.vendor.name} />;
  const answers = (
    <>
      <VendorPrice projectId={projectId} offer={offer} />
      <EarlierPrices projectId={projectId} offer={offer} />
    </>
  );
  const talk = <VendorTalk projectId={projectId} offer={offer} />;
  if (!isWide)
    return (
      <Stack gap={4}>
        {about}
        {answers}
        {work}
        {talk}
      </Stack>
    );
  return (
    <Columns ratios={[1.4, 1]} gap={4.5} align="start">
      <Stack gap={4.5}>
        {about}
        {work}
      </Stack>
      <Stack gap={4.5}>
        {answers}
        {talk}
      </Stack>
    </Columns>
  );
}

interface HeaderProps {
  readonly offer: Offer | undefined;
  readonly onBack: () => void;
}

function Header({ offer, onBack }: HeaderProps) {
  const { isWide } = useWindowClass();
  const title = offer?.option.vendor.name ?? "Your vendors";
  const subtitle = offer ? workLine(offer.option) : undefined;
  const chip = offer ? (
    <StatusChip {...standingChip(offer.option)} testID="vendor-standing" />
  ) : undefined;
  if (!isWide)
    return (
      <Stack gap={2.5}>
        <ScreenHeader title={title} subtitle={subtitle} onBack={onBack} />
        {chip ? <Row>{chip}</Row> : null}
      </Stack>
    );
  return (
    <Stack gap={2}>
      <BackLink label="Back" onPress={onBack} testID="family-vendor-back" />
      <ScreenHeader size="display" title={title} subtitle={subtitle} actions={chip} />
    </Stack>
  );
}

export interface FamilyVendorScreenProps {
  /** The wedding the address names, or every one of theirs: a message about a vendor names the vendor alone. */
  readonly projectIds: readonly string[];
  readonly optionId: string;
  readonly tabBar?: ReactNode;
}

/** The vendor, whichever of their weddings it is for. */
function useOffer(optionId: string, projectIds: readonly string[]) {
  const wedding = useWeddingOfVendor(optionId, projectIds);
  const projectId = wedding.projectId ?? "";
  const { works, offers, error, refetch } = useFamilyWorks(projectId);
  const offer = offers?.find(({ option }) => option.id === optionId);
  const work = works?.find(({ open }) => open.some(({ option }) => option.id === optionId));
  const isMissing = wedding.projectId === null || (offers !== undefined && !offer);
  return {
    projectId,
    offer,
    otherChosen: work?.chosen?.option.vendor.name,
    isMissing,
    error: wedding.error ?? error,
    refetch: wedding.error ? wedding.refetch : refetch,
  };
}

/**
 * One vendor AMPM sent the family, at `/portal/wedding/vendors/[optionId]` (CP-27, AC-08.2, D-333): who they are,
 * their work, the price AMPM shares with the way to say yes, ask for changes or say no, and what is said about them.
 * Never a quote or a margin, and whom to ring only where AMPM decided so (D-335).
 *
 *   <FamilyVendorScreen projectIds={[wedding.id]} optionId={optionId} tabBar={<AppTabBar />} />
 */
export function FamilyVendorScreen({ projectIds, optionId, tabBar }: FamilyVendorScreenProps) {
  const router = useRouter();
  const found = useOffer(optionId, projectIds);
  const { projectId, offer, isMissing, error, refetch } = found;
  const home = familyVendorsHref(projectId || (projectIds[0] ?? ""));
  const onBack = useBackTo(home);
  const stop = useWeddingStops()(projectId);
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<Header offer={offer} onBack={onBack} />}
      testID="family-vendor-screen"
    >
      {offer ? (
        <KeepState key={optionId}>
          <WeddingStopNote stop={stop} />
          <OtherChosen name={found.otherChosen} />
          <TheirAnswer offer={offer} />
          <VendorBody projectId={projectId} offer={offer} />
        </KeepState>
      ) : isMissing ? (
        <EmptyState
          {...VENDOR_NOT_HERE}
          action={{ label: "See your vendors", onPress: () => router.replace(home) }}
          testID="vendor-not-here"
        />
      ) : error ? (
        <OwnWeddingError error={error} onRetry={refetch} />
      ) : (
        <VendorsLoading />
      )}
    </Screen>
  );
}
