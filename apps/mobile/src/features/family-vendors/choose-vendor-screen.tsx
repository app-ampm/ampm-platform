import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { EmptyState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { OwnWeddingTabs } from "../own-weddings/own-wedding-tabs";
import { familyVendorsHref } from "../own-weddings/own-wedding.format";
import { useWeddingStops } from "../own-weddings/use-wedding-stops";
import { WeddingStopNote } from "../own-weddings/wedding-stop-note";
import { ChosenVendor } from "./chosen-vendor";
import { CompareVendors } from "./compare-vendors";
import { chooseTitle, forLine, VENDOR_NOT_HERE } from "./family-vendors.format";
import type { FamilyWork } from "./family-works";
import { LookingAgain } from "./looking-again";
import { useFamilyWorks } from "./use-family-works";
import { VendorsLoading } from "./vendors-loading";
import { chooseLine } from "./vendors-page.format";

interface HeaderProps {
  readonly projectId: string;
  readonly work: FamilyWork | undefined;
}

/** The question and by when to answer it, over the parts of the wedding. */
function Header({ projectId, work }: HeaderProps) {
  const back = useBackTo(familyVendorsHref(projectId));
  const now = new Date();
  const isChoosing = work?.standing === "choose";
  const about = work && (isChoosing ? chooseLine(work, now) : `${forLine(work, now)}.`);
  return (
    <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
      <ScreenHeader
        size="display"
        title={isChoosing ? chooseTitle(work) : (work?.category.name ?? "Your vendors")}
        subtitle={about}
        onBack={back}
        backLabel="All vendors"
      />
      {projectId ? (
        <OwnWeddingTabs projectId={projectId} section="vendors" onReselect={back} />
      ) : null}
    </Stack>
  );
}

interface BodyProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

function Body({ projectId, work }: BodyProps) {
  if (work.chosen) return <ChosenVendor projectId={projectId} chosen={work.chosen} />;
  if (work.standing === "looking") return <LookingAgain work={work} />;
  return <CompareVendors projectId={projectId} work={work} />;
}

export interface ChooseVendorScreenProps {
  readonly projectId: string;
  /** Which kind of work, as the address names it. */
  readonly workKey: string;
  readonly tabBar?: ReactNode;
}

/**
 * Choosing for one kind of work at `/portal/wedding/vendors/choose` (CP-26, AVendors2, D-333): those sent for it side by
 * side, each with its price and what is in it where AMPM has shared one. Once it is settled it shows who was chosen.
 *
 *   <ChooseVendorScreen projectId={wedding.id} workKey={work} tabBar={<AppTabBar />} />
 */
export function ChooseVendorScreen({ projectId, workKey, tabBar }: ChooseVendorScreenProps) {
  const router = useRouter();
  const stop = useWeddingStops()(projectId);
  const { works, error, refetch } = useFamilyWorks(projectId);
  const work = works?.find(({ key }) => key === workKey);
  const toAll = (): void => router.replace(familyVendorsHref(projectId));
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<Header projectId={projectId} work={work} />}
      testID="choose-vendor-screen"
    >
      {!works ? (
        error ? (
          <OwnWeddingError error={error} onRetry={refetch} />
        ) : (
          <VendorsLoading />
        )
      ) : !work ? (
        <EmptyState
          {...VENDOR_NOT_HERE}
          action={{ label: "See your vendors", onPress: toAll }}
          testID="vendor-not-here"
        />
      ) : (
        <KeepState key={work.key}>
          <WeddingStopNote stop={stop} />
          <Body projectId={projectId} work={work} />
        </KeepState>
      )}
    </Screen>
  );
}
