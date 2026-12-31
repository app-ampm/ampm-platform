import { View } from "react-native";

import type { HotelCompareItem } from "@ampm/core";
import { Button, Card, cn, Text } from "@ampm/ui";

import {
  CompareFoot,
  CompareKey,
  CompareValue,
  picturedHotel,
  type ComparePageProps,
} from "./compare-parts";
import {
  compareWords,
  ratesDay,
  type CompareGroup,
  type CompareLine,
} from "./hotel-compare.format";
import { HotelPhoto } from "./hotel-photo";

type Hotels = readonly HotelCompareItem[];

function PhotoRow({ items, saved }: Pick<ComparePageProps, "items" | "saved">) {
  return (
    <View className="flex-row gap-2.5">
      {items.map((item) => (
        <View key={item.id} className="min-w-0 flex-1 gap-2">
          <HotelPhoto hotel={picturedHotel(item, saved)} className="h-24 w-full rounded" isSmall />
          <Text
            variant="heading"
            accessibilityRole="none"
            className={cn("font-display-semibold", items.length > 2 ? "text-lg" : "text-xl")}
          >
            {item.name}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** What tells each hotel apart, in a sentence or two, for a phone whose table is a long way down. */
function InShort({ items, groups, guests }: ComparePageProps) {
  const now = new Date();
  const said = items
    .map((item) => ({ item, words: compareWords(item, groups, guests, now) }))
    .filter(({ words }) => words !== "");
  if (said.length === 0) return null;
  return (
    <Card tone="ivory" padding="none" className="px-5 pb-2 pt-5" testID="compare-in-short">
      <Text variant="heading" className="pb-1.5 font-display-semibold">
        In short
      </Text>
      {said.map(({ item, words }, index) => (
        <Text key={item.id} className={cn("py-3 text-sm", index > 0 && "border-t border-subtle")}>
          <Text weight="bold" className="text-sm">{`${item.name}. `}</Text>
          {words}
        </Text>
      ))}
    </Card>
  );
}

function PhoneLine({ line, items }: { readonly line: CompareLine; readonly items: Hotels }) {
  return (
    <View className="gap-1.5 border-t border-subtle pb-3.5 pt-3">
      {/* Each cell speaks its own line and hotel, so the heading over them is only for the eye. */}
      <Text variant="caption" tone="muted" aria-hidden>
        {line.label}
      </Text>
      <View className="flex-row gap-2.5">
        {line.cells.map((cell, index) => (
          <CompareValue
            key={cell.hotelId}
            hotelName={items[index]?.name ?? ""}
            label={line.label}
            cell={cell}
            look="short"
          />
        ))}
      </View>
    </View>
  );
}

/** When each hotel's rates were checked, over what it costs. */
function RatesDays({ items }: { readonly items: Hotels }) {
  const now = new Date();
  return (
    <View className="flex-row gap-2.5 pb-2 pt-1">
      {items.map((item) => {
        const day = ratesDay(item, now);
        return (
          <Text
            key={item.id}
            variant="caption"
            weight="semibold"
            tone={day.isOld ? "accent" : "primary"}
            accessibilityLabel={`${item.name}: ${day.label}`}
            className="min-w-0 flex-1"
          >
            {day.short}
          </Text>
        );
      })}
    </View>
  );
}

function PhoneGroup({ group, items }: { readonly group: CompareGroup; readonly items: Hotels }) {
  return (
    <View testID={`compare-${group.key}`}>
      <Text variant="heading" className="pb-2 text-4xl">
        {group.title}
      </Text>
      {group.key === "costs" ? <RatesDays items={items} /> : null}
      {group.lines.map((line) => (
        <PhoneLine key={line.key} line={line} items={items} />
      ))}
    </View>
  );
}

/** What the family wrote about each, one under another. */
function PhoneNotes({ items, saved, onEditNote }: ComparePageProps) {
  return (
    <View>
      <Text variant="heading" className="pb-2 text-4xl">
        Your notes
      </Text>
      <View className="border-b border-subtle">
        {items.map((item) => {
          const entry = saved.get(item.id);
          const words = entry?.note ? "Edit" : "Add";
          return (
            <View key={item.id} className="flex-row items-center gap-4 border-t border-subtle py-2">
              <View className="min-w-0 flex-1">
                <Text weight="semibold" tone="primary" className="text-md">
                  {item.name}
                </Text>
                <Text variant="bodySmall">{entry?.note ?? "Nothing noted yet."}</Text>
              </View>
              {entry ? (
                <Button
                  variant="link"
                  accessibilityLabel={`${words}, your note on ${item.name}`}
                  onPress={() => onEditNote(entry.id)}
                >
                  {words}
                </Button>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Two to four hotels side by side on a phone (AmCompare): their pictures, what tells them apart in short, then a line for
 * each thing worth weighing with the best of them ticked, and the family's own notes. What to do next is in the page's foot.
 */
export function ComparePhone(page: ComparePageProps) {
  const { items, saved, groups, differences } = page;
  return (
    <View className="gap-7" testID="compare-phone">
      <View className="gap-5" testID="compare-card">
        <PhotoRow items={items} saved={saved} />
        <InShort {...page} />
        <CompareKey {...differences} />
      </View>
      {groups.map((group) => (
        <PhoneGroup key={group.key} group={group} items={items} />
      ))}
      <PhoneNotes {...page} />
      <CompareFoot look="short" />
    </View>
  );
}
