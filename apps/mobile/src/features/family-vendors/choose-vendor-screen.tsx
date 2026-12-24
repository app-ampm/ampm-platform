import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { EmptyState, Screen, ScreenHeader, Stack, StatusChip } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { familyVendorsHref } from "../own-weddings/own-wedding.format";
import { useWeddingStops } from "../own-weddings/use-wedding-stops";
import { WeddingStopNote } from "../own-weddings/wedding-stop-note";
import { ChosenVendor } from "./chosen-vendor";
import { CompareVendors } from "./compare-vendors";
import { chooseBy, chooseTitle, forLine, VENDOR_NOT_HERE, workLine } from "./family-vendors.format";
import type { FamilyWork } from "./family-works";
import { LookingAgain } from "./looking-again";
import { useFamilyWorks } from "./use-family-works";
import { VendorsLoading } from "./vendors-loading";

interface HeaderProps {
  readonly work: FamilyWork | undefined;
  readonly onBack: () => void;
}

function Header({ work, onBack }: HeaderProps) {
  const { isWide } = useWindowClass();
  const isChoosing = work?.standing === "choose";
  const by = isChoosing ? chooseBy(work, new Date()) : null;
  const line = work ? workLine(work) : undefined;
  if (!isWide)
    return (
      <ScreenHeader
        title={isChoosing ? "Choose one" : (work?.category.name ?? "Your vendors")}
        subtitle={by ? `${line}. ${by}` : line}
        onBack={onBack}
        backLabel="Back to your vendors"
      />
    );
  return (
    <Stack gap={2}>
      <BackLink label="Vendors" onPress={onBack} testID="choose-vendor-back" />
      <ScreenHeader
        size="display"
        title={isChoosing ? chooseTitle(work) : (work?.category.name ?? "Your vendors")}
        subtitle={work ? forLine(work, new Date()) : undefined}
        actions={
          by ? <StatusChip label={by} tone="danger" icon="clock" testID="choose-by" /> : undefined
        }
      />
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
 * Choosing for one kind of work at `/portal/wedding/vendors/choose` (CP-26, Portal-Vendor and App-VendorPick, D-333):
 * those sent for it side by side, each with its price where AMPM has shared one. Once it is settled it shows who was
 * chosen.
 *
 *   <ChooseVendorScreen projectId={wedding.id} workKey={work} tabBar={<AppTabBar />} />
 */
export function ChooseVendorScreen({ projectId, workKey, tabBar }: ChooseVendorScreenProps) {
  const router = useRouter();
  const onBack = useBackTo(familyVendorsHref(projectId));
  const stop = useWeddingStops()(projectId);
  const { works, error, refetch } = useFamilyWorks(projectId);
  const work = works?.find(({ key }) => key === workKey);
  const toAll = (): void => router.replace(familyVendorsHref(projectId));
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<Header work={work} onBack={onBack} />}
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
