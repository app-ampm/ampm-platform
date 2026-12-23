import { View } from "react-native";

import { Button, Card, cn, Row, StatusChip, Text } from "@ampm/ui";

import { TickedList } from "@/components/ticked-list";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { familyVendorHref } from "../own-weddings/own-wedding.format";
import { ChooseVendor } from "./choose-vendor";
import { noPriceLine, priceText, standingChip, vendorPitch } from "./family-vendors.format";
import { isShortlisted, priceOn, type Offer } from "./family-works";
import { VendorPhoto } from "./vendor-photo";

export interface CompareCardProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** The one the page's gold is on: AMPM's pick, or the only one there is. */
  readonly isMain: boolean;
  /** Says which are on the shortlist, where some of them aren't. */
  readonly marksShortlist: boolean;
}

/** Who they are, that they are on the shortlist, and what they would do. */
function Words({ offer, marksShortlist }: Pick<CompareCardProps, "offer" | "marksShortlist">) {
  const { option } = offer;
  return (
    <>
      <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
        {option.vendor.name}
      </Text>
      {marksShortlist && isShortlisted(offer) ? (
        <Row>
          <StatusChip {...standingChip(option)} wraps />
        </Row>
      ) : null}
      <Text tone="muted" numberOfLines={6}>
        {vendorPitch(option)}
      </Text>
    </>
  );
}

/** What they pay, or that AMPM has still to ask them; and what they would do, or what the price holds. */
function Price({ offer }: Pick<CompareCardProps, "offer">) {
  const price = priceOn(offer);
  return (
    <>
      {price ? (
        <Text variant="heading" className="text-xl md:text-3xl" testID="compare-price">
          {priceText(price)}
        </Text>
      ) : (
        <Text tone="muted">{noPriceLine(offer)}</Text>
      )}
      <TickedList items={price?.inclusions ?? []} />
    </>
  );
}

/**
 * One of those to choose from, beside the others (App-VendorPick, Portal-Vendor): AMPM's pick has the gold outline and
 * the page's gold button.
 *
 *   <CompareCard projectId={wedding.id} offer={offer} isMain={offer === pick} marksShortlist />
 */
export function CompareCard({ projectId, offer, isMain, marksShortlist }: CompareCardProps) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const { option } = offer;
  const { vendor, isPick } = option;
  return (
    <Card
      tone="paper"
      padding="none"
      className={cn(
        "grow overflow-hidden rounded-xl md:rounded-3xl",
        isPick ? "border-2 border-brand" : "",
      )}
      testID={`compare-${option.id}`}
    >
      <VendorPhoto option={option} showsPick className="h-28 md:h-48" />
      <View className="grow gap-2.5 p-3.5 md:gap-3.5 md:p-6">
        <Words offer={offer} marksShortlist={marksShortlist} />
        <Price offer={offer} />
        <View className="mt-auto gap-1.5 pt-1.5">
          <ChooseVendor projectId={projectId} offer={offer} isMain={isMain} />
          <Button
            variant="ghost"
            fullWidth
            accessibilityLabel={`See the work of ${vendor.name}`}
            {...link(familyVendorHref(projectId, option.id))}
            testID={`compare-open-${option.id}`}
          >
            {isWide ? "See their work" : "Their work"}
          </Button>
        </View>
      </View>
    </Card>
  );
}
