import { Pressable, View } from "react-native";

import { Button, Card, cn, focusRingStyles, pagePress, Row, StatusChip, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { familyVendorHref } from "../own-weddings/own-wedding.format";
import { ChooseVendor } from "./choose-vendor";
import { priceText, standingChip, vendorPitch } from "./family-vendors.format";
import { isShortlisted, priceOn, type Offer } from "./family-works";
import { NotForUs } from "./not-for-us";
import { useVendorChoice } from "./use-vendor-choice";
import { VendorPhoto } from "./vendor-photo";

export interface DeckCardProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** Which of how many, from nought. */
  readonly place: { readonly at: number; readonly of: number };
  /** Look at the one before (-1) or after (1), round and round. */
  readonly onTurn: (by: number) => void;
  /** They were put on the shortlist, or said no to. */
  readonly onAnswered: () => void;
}

/** "3 of 3", with the way to the one before and the one after. */
function Place({ place: { at, of }, onTurn }: Pick<DeckCardProps, "place" | "onTurn">) {
  if (of < 2) return null;
  return (
    <Row gap={2} justify="between" align="center">
      <Text weight="semibold" tone="muted">{`${at + 1} of ${of}`}</Text>
      <Row gap={1}>
        <Button
          variant="ghost"
          size="sm"
          icon="arrow-left"
          accessibilityLabel="The one before"
          onPress={() => onTurn(-1)}
          testID="vendor-card-back"
        />
        <Button
          variant="ghost"
          size="sm"
          icon="arrow-right"
          accessibilityLabel="The next one"
          onPress={() => onTurn(1)}
          testID="vendor-card-next"
        />
      </Row>
    </Row>
  );
}

/** Who they are, what they would do and the price, the whole of it the way to their page. */
function Words({ projectId, offer }: Pick<DeckCardProps, "projectId" | "offer">) {
  const link = usePageLink();
  const { option } = offer;
  const price = priceOn(offer);
  return (
    <Pressable
      {...pagePress(link(familyVendorHref(projectId, option.id)))}
      accessibilityLabel={`${option.vendor.name}. See their work`}
      className={cn("gap-1.5 rounded-lg active:opacity-80", focusRingStyles)}
      testID="vendor-card-open"
    >
      <Row gap={3} justify="between" align="center" wrap>
        <Text variant="heading" className="min-w-36 flex-1 text-2xl">
          {option.vendor.name}
        </Text>
        {price ? (
          <Text weight="extrabold" className="text-lg">
            {priceText(price)}
          </Text>
        ) : null}
      </Row>
      <Text tone="muted">{vendorPitch(option)}</Text>
      <Text weight="bold" tone="accent">
        See their work
      </Text>
    </Pressable>
  );
}

/** Not for us, and what else can be said: for later, or yes where there is nobody to compare with. */
function Answers({ projectId, offer, place, onAnswered }: Omit<DeckCardProps, "onTurn">) {
  const { shortlist, isShortlisting } = useVendorChoice(projectId, offer);
  if (!offer.option.canDecide) return null;
  const no = <NotForUs projectId={projectId} offer={offer} onGone={onAnswered} />;
  if (place.of === 1)
    return (
      <View className="gap-2.5">
        <ChooseVendor projectId={projectId} offer={offer} isMain />
        <Row gap={0}>{no}</Row>
      </View>
    );
  return (
    <Row gap={2.5}>
      {no}
      {isShortlisted(offer) ? null : (
        <Button
          icon="heart"
          loading={isShortlisting}
          onPress={() => shortlist(onAnswered)}
          accessibilityLabel={`Put ${offer.option.vendor.name} on your shortlist`}
          className="flex-auto"
          testID="vendor-shortlist"
        >
          Shortlist
        </Button>
      )}
    </Row>
  );
}

/**
 * One vendor on a phone's deck (App-Vendors): the picture, who they are and the price, and what the family says of
 * them.
 *
 *   <DeckCard projectId={wedding.id} offer={offer} place={{ at: 0, of: 3 }} onTurn={turn} onAnswered={next} />
 */
export function DeckCard(props: DeckCardProps) {
  const { projectId, offer, place, onTurn } = props;
  return (
    <Card tone="paper" padding="none" className="overflow-hidden rounded-xl" testID="vendor-card">
      <VendorPhoto option={offer.option} showsPick className="h-56" />
      <View className="gap-3.5 p-4.5">
        <Place place={place} onTurn={onTurn} />
        {isShortlisted(offer) ? (
          <Row>
            <StatusChip {...standingChip(offer.option)} />
          </Row>
        ) : null}
        <Words projectId={projectId} offer={offer} />
        <Answers {...props} />
      </View>
    </Card>
  );
}
