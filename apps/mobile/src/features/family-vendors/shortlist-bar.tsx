import { View } from "react-native";

import { capitalised, countWord } from "@ampm/core";
import { Avatar, Button, Card, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { chooseVendorHref } from "../own-weddings/own-wedding.format";
import { isShortlisted, type FamilyWork, type Offer } from "./family-works";

const FACES = 3;

export interface ShortlistBarProps {
  readonly projectId: string;
  readonly work: FamilyWork;
  /** The card over it: while that one can still be shortlisted, the gold is there. */
  readonly card: Offer;
}

/**
 * Who is on the shortlist, and the way to compare them (App-Vendors); nothing where there is nobody to compare.
 *
 *   <ShortlistBar projectId={wedding.id} work={work} card={card} />
 */
export function ShortlistBar({ projectId, work, card }: ShortlistBarProps) {
  const link = usePageLink();
  const shortlist = work.open.filter(isShortlisted);
  if (work.open.length < 2) return null;
  const isReady = shortlist.length >= 2;
  const count = capitalised(countWord(shortlist.length));
  const words = shortlist.length === 0 ? "Or see them side by side" : `${count} on your shortlist`;
  const isMain = isReady && card.option.canDecide && isShortlisted(card);
  return (
    <Card
      className="flex-row items-center gap-3 rounded-xl py-3 pl-4 pr-3"
      testID="vendor-shortlist-bar"
    >
      {shortlist.length > 0 ? (
        <View className="flex-row gap-1">
          {shortlist.slice(0, FACES).map(({ option }) => (
            <Avatar key={option.id} name={option.vendor.name} tone="brand" />
          ))}
        </View>
      ) : null}
      <Text weight="semibold" className="min-w-0 flex-1">
        {words}
      </Text>
      <Button
        variant={isMain ? "primary" : "paper"}
        {...link(chooseVendorHref(projectId, work.key))}
        testID="vendor-compare"
      >
        Compare
      </Button>
    </Card>
  );
}
