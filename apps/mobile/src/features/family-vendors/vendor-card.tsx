import { Pressable, View } from "react-native";

import { Card, CheckList, cn, focusRingStyles, Icon, pagePress, Row, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { familyVendorHref } from "../own-weddings/own-wedding.format";
import { useIsOver } from "../own-weddings/use-is-over";
import { ChooseVendor } from "./choose-vendor";
import { noPriceLine, priceText, vendorPitch } from "./family-vendors.format";
import { priceOn, type Offer } from "./family-works";
import { NotForUs } from "./not-for-us";
import { OnShortlist, Shortlist } from "./shortlist";
import { VendorPhoto } from "./vendor-photo";

export interface VendorCardProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** The only one there is, so the yes to it is the page's gold button and there is no shortlist to put it on. */
  readonly isAlone: boolean;
  /** Beside the others with what is in each price, to choose from alone. */
  readonly isComparing?: boolean | undefined;
}

/** Their work, who they are and what they would do, the whole of it the way to their page. */
function Who({ projectId, offer: { option } }: Pick<VendorCardProps, "projectId" | "offer">) {
  const link = usePageLink();
  const { id, vendor } = option;
  return (
    <Pressable
      {...pagePress(link(familyVendorHref(projectId, id)))}
      accessibilityLabel={`${vendor.name}. See their work`}
      className={cn("rounded-md active:opacity-80", focusRingStyles)}
      testID={`vendor-open-${id}`}
    >
      <VendorPhoto option={option} showsPick className="h-40 md:h-56" />
      <View className="gap-1 px-5 pt-5 md:px-6">
        <Row gap={3} justify="between" align="center">
          <Text variant="heading" accessibilityRole="none" className="min-w-0 flex-1 md:text-3xl">
            {vendor.name}
          </Text>
          <Icon name="arrow-right" size="sm" tone="accent" />
        </Row>
        <Text className="text-md">{vendorPitch(option)}</Text>
      </View>
    </Pressable>
  );
}

/** What they pay and what for, or that AMPM has still to ask them. */
function Price({ projectId, offer, isComparing }: Omit<VendorCardProps, "isAlone">) {
  const isOver = useIsOver(projectId);
  const price = priceOn(offer);
  if (!price) return <Text className="text-sm">{noPriceLine(offer, isOver)}</Text>;
  return (
    <>
      <View className="gap-0.5">
        <Text weight="semibold" tone="primary" className="text-md" testID="vendor-card-price">
          {priceText(price)}
        </Text>
        <Text className="text-sm">{price.title}</Text>
      </View>
      {isComparing && price.inclusions.length > 0 ? <CheckList items={price.inclusions} /> : null}
    </>
  );
}

/** For later, yes, or no; beside the others only yes, and for who can't choose nothing. */
function Answers({ projectId, offer, isAlone, isComparing = false }: VendorCardProps) {
  const { canDecide } = offer.option;
  return (
    <View className="mt-auto gap-1.5">
      <Row gap={2.5} align="center" wrap>
        <OnShortlist offer={offer} />
        {canDecide && !isAlone && !isComparing ? (
          <Shortlist projectId={projectId} offer={offer} />
        ) : null}
        <ChooseVendor projectId={projectId} offer={offer} isMain={isAlone} />
      </Row>
      {canDecide && !isComparing ? (
        <Row gap={0}>
          <NotForUs projectId={projectId} offer={offer} />
        </Row>
      ) : null}
    </View>
  );
}

/**
 * One of those to choose from (AVendors2): the picture, who they are and the price, and what the family says of them.
 *
 *   <VendorCard projectId={wedding.id} offer={offer} isAlone={false} />
 */
export function VendorCard(props: VendorCardProps) {
  const { projectId, offer, isComparing } = props;
  return (
    <Card padding="none" className="grow overflow-hidden" testID={`vendor-card-${offer.option.id}`}>
      <Who projectId={projectId} offer={offer} />
      <View className="grow gap-4 p-5 pt-3.5 md:px-6 md:pb-6">
        <Price {...{ projectId, offer, isComparing }} />
        <Answers {...props} />
      </View>
    </Card>
  );
}
