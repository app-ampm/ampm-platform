import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { CheckList, Text } from "@ampm/ui";

import { HotelLinks } from "./hotel-links";
import { hasHotelLocation } from "./hotel-page.format";
import { foodRows, journeys, whereLines } from "./hotel-practical.format";
import { HotelVerifiedLine } from "./hotel-verified-line";

interface PartProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly testID: string;
}

/** One of the three columns; they stand one under another on a phone. */
function Part({ title, children, testID }: PartProps) {
  return (
    <View className="gap-3 md:min-w-72 md:flex-1 lg:gap-4.5" testID={testID}>
      <Text variant="heading" className="font-display-semibold lg:text-4xl">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** How far the city, the station and the airport are, and the links out to a map. Never a picture of a map (D-248). */
function GettingThere({ hotel }: { readonly hotel: HotelDetailView }) {
  if (!hasHotelLocation(hotel)) return null;
  return (
    <Part title="Getting there" testID="hotel-location">
      <View>
        {journeys(hotel.access).map(({ key, figure, place, detail }) => (
          <View key={key} className="flex-row items-baseline gap-4 border-t border-subtle py-2.5">
            <Text variant="heading" accessibilityRole="text" className="w-24 font-display-semibold">
              {figure}
            </Text>
            <View className="flex-1">
              <Text tone="primary" className="text-md">
                {place}
              </Text>
              {detail ? (
                <Text tone="muted" className="text-md">
                  {detail}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
        <View className="gap-1 border-t border-subtle pt-3">
          {whereLines(hotel.address, hotel.access).map((line) => (
            <Text key={line} className="text-md">
              {line}
            </Text>
          ))}
          <HotelLinks hotel={hotel} />
        </View>
      </View>
    </Part>
  );
}

function FoodAndDrink({ hotel }: { readonly hotel: HotelDetailView }) {
  const rows = foodRows(hotel.food);
  if (rows.length === 0) return null;
  return (
    <Part title="Food and drink" testID="hotel-food">
      <View className="border-b border-subtle">
        {rows.map(({ key, label, value }) => (
          <View
            key={key}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            className="flex-row justify-between gap-5 border-t border-subtle py-3"
          >
            <Text tone="primary" className="shrink text-md">
              {label}
            </Text>
            <Text weight="bold" align="right" className="flex-1 text-md">
              {value}
            </Text>
          </View>
        ))}
      </View>
    </Part>
  );
}

function AtTheHotel({ hotel }: { readonly hotel: HotelDetailView }) {
  const { facilities, parentGroup } = hotel;
  if (facilities.length === 0 && !parentGroup) return null;
  return (
    <Part title="At the hotel" testID="hotel-about">
      {facilities.length > 0 ? <CheckList items={facilities} /> : null}
      {parentGroup ? <Text className="text-md">{`Part of ${parentGroup}`}</Text> : null}
    </Part>
  );
}

/** Whether the ivory band has anything on it. */
export const hasPractical = (hotel: HotelDetailView): boolean =>
  hasHotelLocation(hotel) ||
  foodRows(hotel.food).length > 0 ||
  hotel.facilities.length > 0 ||
  Boolean(hotel.parentGroup);

/** What a family reads rather than looks at, on the page's one ivory band: the way there, the food, the hotel itself. */
export function HotelPractical({ hotel }: { readonly hotel: HotelDetailView }) {
  return (
    <View className="gap-10 md:gap-12">
      <View className="gap-10 md:flex-row md:flex-wrap md:gap-14">
        <GettingThere hotel={hotel} />
        <FoodAndDrink hotel={hotel} />
        <AtTheHotel hotel={hotel} />
      </View>
      <HotelVerifiedLine hotel={hotel} />
    </View>
  );
}
