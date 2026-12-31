import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";
import { View } from "react-native";

import { useWeddingOfVendor } from "@ampm/api-client";
import { EmptyState, Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { OwnWeddingTabs } from "../own-weddings/own-wedding-tabs";
import { familyVendorsHref } from "../own-weddings/own-wedding.format";
import { useWeddingStops } from "../own-weddings/use-wedding-stops";
import { vendorAbout, VENDOR_NOT_HERE } from "./family-vendors.format";
import { isAsked, type Offer } from "./family-works";
import { useFamilyWorks } from "./use-family-works";
import { VendorAnswers } from "./vendor-answers";
import { VendorHero } from "./vendor-hero";
import { VendorPage } from "./vendor-page";
import { VendorsLoading } from "./vendors-loading";

export interface FamilyVendorScreenProps {
  /** The wedding the address names, or every one of theirs: a message about a vendor names the vendor alone. */
  readonly projectIds: readonly string[];
  readonly optionId: string;
  readonly tabBar?: ReactNode;
}

/** The vendor, whichever of their weddings it is for. */
function useOffer({ optionId, projectIds }: FamilyVendorScreenProps) {
  const wedding = useWeddingOfVendor(optionId, projectIds);
  const projectId = wedding.projectId ?? "";
  const { works, offers, error, refetch } = useFamilyWorks(projectId);
  const offer = offers?.find(({ option }) => option.id === optionId);
  const work = works?.find(({ open }) => open.some(({ option }) => option.id === optionId));
  const isMissing = wedding.projectId === null || (offers !== undefined && !offer);
  return {
    // One that is not found is still looked for on the only wedding the address can mean.
    projectId: projectId || (projectIds.length === 1 ? (projectIds[0] ?? "") : ""),
    offer,
    otherChosen: work?.chosen?.option.vendor.name,
    isMissing,
    error: wedding.error ?? error,
    refetch: wedding.error ? wedding.refetch : refetch,
  };
}

type Found = ReturnType<typeof useOffer>;

interface TopProps {
  readonly found: Found;
  readonly onBack: () => void;
}

const Tabs = ({ found: { projectId }, onBack }: TopProps) =>
  projectId ? <OwnWeddingTabs projectId={projectId} section="vendors" onReselect={onBack} /> : null;

function Header({ found, onBack }: TopProps) {
  const option = found.offer?.option;
  return (
    <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
      <ScreenHeader
        size="display"
        title={option?.vendor.name ?? "Your vendors"}
        subtitle={option ? vendorAbout(option) : undefined}
        onBack={onBack}
        backLabel="All vendors"
      />
      <Tabs found={found} onBack={onBack} />
    </Stack>
  );
}

/** While there is no vendor to show: that it isn't here, why it can't be read, or that it is on its way. */
function NoVendor({ found, home }: { readonly found: Found; readonly home: Href }) {
  const router = useRouter();
  const { isMissing, error, refetch } = found;
  if (isMissing)
    return (
      <EmptyState
        {...VENDOR_NOT_HERE}
        action={{ label: "See your vendors", onPress: () => router.replace(home) }}
        testID="vendor-not-here"
      />
    );
  return error ? <OwnWeddingError error={error} onRetry={refetch} /> : <VendorsLoading />;
}

/** The answers at a phone's foot, while the reader has one to give. */
function useFoot({ offer, projectId }: Found): ReactNode {
  const isPhone = !useLayoutAt("md");
  const isStopped = useWeddingStops()(projectId) !== null;
  if (!isPhone || !offer || isStopped || !isAsked(offer)) return undefined;
  return <VendorAnswers projectId={projectId} offer={offer} look="row" />;
}

/** Whether the vendor has a picture to open a phone's page on; without one it opens as any other page does. */
const useHasHero = (offer: Offer | undefined): boolean =>
  !useLayoutAt("md") && Boolean(offer?.option.vendor.coverUrl);

/**
 * One vendor AMPM sent the family, at `/portal/wedding/vendors/[optionId]` (CP-27, AC-08.2, AVendorOffer, D-333): what
 * they would do, their work, the price AMPM shares with the way to say yes, ask for changes or say no, and what is said
 * about them. Never a quote or a margin, and whom to ring only where AMPM decided so (D-335). A phone keeps the answers
 * at the page's foot, in place of the menu while one is asked for.
 *
 *   <FamilyVendorScreen projectIds={[wedding.id]} optionId={optionId} tabBar={<AppTabBar />} />
 */
export function FamilyVendorScreen(props: FamilyVendorScreenProps) {
  const { projectIds, optionId, tabBar } = props;
  const found = useOffer(props);
  const { projectId, offer, otherChosen } = found;
  const home = familyVendorsHref(projectId || (projectIds[0] ?? ""));
  const onBack = useBackTo(home);
  const foot = useFoot(found);
  const hasHero = useHasHero(offer);
  const top = { found, onBack };
  const page = offer ? (
    <VendorPage {...{ projectId, offer, otherChosen, hasHero }} isAnsweredAtFoot={Boolean(foot)} />
  ) : (
    <NoVendor found={found} home={home} />
  );
  // Around the whole of it: a question asked from the foot stays open while the page is read again.
  return (
    <KeepState key={optionId}>
      <Screen
        {...(hasHero
          ? { width: "full", edges: "bleed", contentClassName: "grow gap-0 px-0 pt-0" }
          : { width: "split", header: <Header {...top} /> })}
        footer={foot}
        // The answers take the menu's place, as a phone has room for one bar.
        tabBar={foot ? undefined : tabBar}
        testID="family-vendor-screen"
      >
        {hasHero && offer ? (
          <>
            <VendorHero projectId={projectId} option={offer.option} onBack={onBack} />
            <View className="gap-6 px-5 pt-3">
              <Tabs {...top} />
              {page}
            </View>
          </>
        ) : (
          page
        )}
      </Screen>
    </KeepState>
  );
}
