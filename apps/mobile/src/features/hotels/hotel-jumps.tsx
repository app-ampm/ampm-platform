import { useRef, type ComponentRef, type RefObject } from "react";
import { Pressable, type View } from "react-native";

import { ScrollRow, Text, cn, focusRingStyles, useScrollToPart } from "@ampm/ui";

import type { HotelPart, HotelPartLink } from "./hotel-page.format";

type PartRef = RefObject<ComponentRef<typeof View> | null>;
export type HotelPartRefs = Readonly<Record<HotelPart, PartRef>>;

/** Where each part of the page is, for the links over it. */
export function useHotelPartRefs(): HotelPartRefs {
  const overview: PartRef = useRef(null);
  const venues: PartRef = useRef(null);
  const rooms: PartRef = useRef(null);
  const practical: PartRef = useRef(null);
  const weddings: PartRef = useRef(null);
  return { overview, venues, rooms, practical, weddings };
}

interface HotelJumpsProps {
  readonly links: readonly HotelPartLink[];
  readonly parts: HotelPartRefs;
}

/**
 * The page's own links to its parts, at the head of it (AHotel): whoever wants the rooms goes there at once. They leave with the page
 * as it scrolls, so the first is always the one in front of the reader.
 */
export function HotelJumps({ links, parts }: HotelJumpsProps) {
  const scrollTo = useScrollToPart();
  return (
    <ScrollRow
      bleeds
      accessibilityLabel="On this page"
      className="lg:mx-0"
      contentClassName="gap-6.5 py-0 lg:gap-8 lg:px-0"
      testID="hotel-jumps"
    >
      {links.map(({ part, label }) => {
        const isHere = part === "overview";
        return (
          <Pressable
            key={part}
            accessibilityRole="button"
            onPress={() => scrollTo(parts[part])}
            className={cn(
              "min-h-13 justify-center border-b-2 active:opacity-80 lg:min-h-18",
              isHere ? "border-brand" : "border-transparent web:hover:border-strong",
              focusRingStyles,
            )}
            testID={`hotel-jump-${part}`}
          >
            <Text variant="label" tone={isHere ? "primary" : "body"}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollRow>
  );
}
