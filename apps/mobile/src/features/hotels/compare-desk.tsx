import type { ReactNode } from "react";
import { View } from "react-native";

import type { HotelCompareItem } from "@ampm/core";
import { Button, Card, cn, Icon, Text, useLayoutAt } from "@ampm/ui";

import { CompareAction } from "./compare-action";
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
import { destinationLabel } from "./hotels.format";

/** The label's column is a little narrower than a hotel's, which share the rest. */
const LABEL_COLUMN = "w-1/5 shrink-0 pr-5";
const HOTEL_COLUMN = "min-w-0 flex-1 pr-5";

/** The columns under each other all down the page: what the row is about, then one for each hotel. */
function CompareRow({
  label,
  className,
  children,
}: {
  readonly label: ReactNode;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <View className={cn("flex-row", className)}>
      <View className={LABEL_COLUMN}>{label}</View>
      {children}
    </View>
  );
}

/** A hotel at the head of its column: its picture, its name, what tells it apart and the next step. */
function HotelHead({
  item,
  page,
}: {
  readonly item: HotelCompareItem;
  readonly page: ComparePageProps;
}) {
  const isDesk = useLayoutAt("lg");
  const words = compareWords(item, page.groups, page.guests, new Date());
  return (
    <View className={cn(HOTEL_COLUMN, "gap-3.5")}>
      <HotelPhoto hotel={picturedHotel(item, page.saved)} className="h-40 w-full rounded lg:h-56" />
      <View className="gap-1">
        <Text variant="heading" className="lg:text-4xl">
          {item.name}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {destinationLabel(item.destination)}
        </Text>
      </View>
      {words ? <Text className="grow text-md">{words}</Text> : <View className="grow" />}
      {page.canAsk ? (
        <CompareAction item={item} enquiry={page.enquiries.get(item.id)} isShort={!isDesk} />
      ) : null}
    </View>
  );
}

/** A hotel's name again over a part's figures, with the day its rates were checked over what it costs. */
function ColumnName({ item, isCosts }: { readonly item: HotelCompareItem; isCosts: boolean }) {
  const day = ratesDay(item, new Date());
  return (
    <View className={cn(HOTEL_COLUMN, "justify-end pb-3")}>
      <Text variant="caption" weight="semibold" tone="primary" aria-hidden>
        {item.name}
      </Text>
      {isCosts ? (
        <View className="flex-row items-center gap-1.5">
          {day.isOld || day.label === "On request" ? null : (
            <Icon name="check" size="xs" tone="accent" />
          )}
          <Text
            variant="caption"
            tone={day.isOld ? "accent" : "body"}
            accessibilityLabel={`${item.name}: ${day.label}`}
          >
            {day.label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function DeskLine({
  line,
  items,
}: {
  readonly line: CompareLine;
  readonly items: readonly HotelCompareItem[];
}) {
  return (
    <CompareRow
      className="min-h-13 items-center border-t border-subtle py-3.5"
      // Each cell speaks its own line and hotel, so the heading beside them is only for the eye.
      label={
        <Text tone="body" className="text-md" aria-hidden>
          {line.label}
        </Text>
      }
    >
      {line.cells.map((cell, index) => (
        <CompareValue
          key={cell.hotelId}
          hotelName={items[index]?.name ?? ""}
          label={line.label}
          cell={cell}
          look="full"
          className="pr-5"
        />
      ))}
    </CompareRow>
  );
}

function DeskGroup({
  group,
  items,
}: {
  readonly group: CompareGroup;
  readonly items: readonly HotelCompareItem[];
}) {
  return (
    <View className="border-b border-subtle" testID={`compare-${group.key}`}>
      <CompareRow
        label={
          <Text variant="heading" className="pb-2.5 lg:text-4xl">
            {group.title}
          </Text>
        }
      >
        {items.map((item) => (
          <ColumnName key={item.id} item={item} isCosts={group.key === "costs"} />
        ))}
      </CompareRow>
      {group.lines.map((line) => (
        <DeskLine key={line.key} line={line} items={items} />
      ))}
    </View>
  );
}

/** What the family wrote about each, under its column. */
function DeskNotes({ items, saved, onEditNote }: ComparePageProps) {
  return (
    <CompareRow
      label={
        <Text variant="heading" className="lg:text-4xl">
          Your notes
        </Text>
      }
    >
      {items.map((item) => {
        const entry = saved.get(item.id);
        const words = entry?.note ? "Edit" : "Add a note";
        return (
          <View key={item.id} className={HOTEL_COLUMN}>
            <Card tone="paper" padding="none" className="grow justify-between gap-1 px-5 pb-2 pt-4">
              {entry?.note ? (
                <Text tone="primary" className="font-display-italic text-xl lining-nums">
                  {entry.note}
                </Text>
              ) : (
                <Text variant="bodySmall" tone="muted">
                  Nothing noted yet
                </Text>
              )}
              {entry ? (
                <Button
                  variant="link"
                  accessibilityLabel={`${words}, your note on ${item.name}`}
                  onPress={() => onEditNote(entry.id)}
                  className="self-start"
                >
                  {words}
                </Button>
              ) : null}
            </Card>
          </View>
        );
      })}
    </CompareRow>
  );
}

/**
 * Two to four hotels side by side from 768 (ACompare): each headed by its picture, its name and the next step, then a
 * table for whether everyone fits, what it costs and what else tells them apart, and the family's own notes.
 */
export function CompareDesk(page: ComparePageProps) {
  const { items, groups, differences } = page;
  // A tablet's first column is too narrow for the switch, which stands over the table there.
  const isDesk = useLayoutAt("lg");
  const key = <CompareKey {...differences} />;
  return (
    <View className="gap-9 lg:gap-12" testID="compare-card">
      <CompareRow label={isDesk ? <View className="grow justify-end">{key}</View> : null}>
        {items.map((item) => (
          <HotelHead key={item.id} item={item} page={page} />
        ))}
      </CompareRow>
      {isDesk ? null : key}
      {groups.map((group) => (
        <DeskGroup key={group.key} group={group} items={items} />
      ))}
      <DeskNotes {...page} />
      <View className="border-t border-subtle pt-4">
        <CompareFoot look="full" />
      </View>
    </View>
  );
}
