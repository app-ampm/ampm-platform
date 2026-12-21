import type { ReactNode } from "react";
import { View } from "react-native";

import { countWord, type HotelCompareItem } from "@ampm/core";
import { Card, cn, Icon, Row, Text } from "@ampm/ui";

import { CompareAction } from "./compare-action";
import type { ComparePageProps } from "./compare-screen";
import { cellSpoken, type CompareCell, type CompareLine } from "./hotel-compare.format";
import { HotelPhoto } from "./hotel-photo";

/** The label's column is a little narrower than a hotel's; they share whatever width the card has. */
const LABEL_COLUMN = "w-1/5 px-2.5";
const HOTEL_COLUMN = "min-w-0 flex-1 px-2.5";

interface HeadingProps extends Pick<ComparePageProps, "covers" | "enquiries" | "canAsk"> {
  readonly item: HotelCompareItem;
}

function HotelColumnHeading({ item, covers, enquiries, canAsk }: HeadingProps) {
  return (
    <View className={cn(HOTEL_COLUMN, "gap-3 pb-3.5")}>
      <HotelPhoto
        hotel={{ ...item, coverUrl: item.coverUrl ?? covers.get(item.id) ?? null }}
        className="h-32 w-full rounded-xl lg:h-40"
      />
      <Text variant="heading" accessibilityRole="header" className="grow text-xl lg:text-2xl">
        {item.name}
      </Text>
      {canAsk ? <CompareAction item={item} enquiry={enquiries.get(item.id)} short={false} /> : null}
    </View>
  );
}

function DeskCell({
  hotelName,
  label,
  cell,
}: {
  readonly hotelName: string;
  readonly label: string;
  readonly cell: CompareCell;
}) {
  return (
    <View
      accessible
      accessibilityLabel={cellSpoken(hotelName, label, cell)}
      className={cn(HOTEL_COLUMN, "justify-center")}
    >
      {cell.isBest ? (
        <Row
          gap={1.5}
          align="center"
          className="on-peacock min-h-9 self-start rounded-full bg-surface px-3"
        >
          <Icon name="check" size="sm" />
          <Text weight="bold" className="tabular-nums">
            {cell.text}
          </Text>
        </Row>
      ) : (
        <Text weight="bold" className="tabular-nums lg:text-lg">
          {cell.text}
        </Text>
      )}
    </View>
  );
}

function DeskLine({
  line,
  names,
}: {
  readonly line: CompareLine;
  readonly names: ReadonlyMap<string, string>;
}): ReactNode {
  return (
    <Row gap={0} align="center" className="min-h-14 border-t border-subtle py-2">
      {/* Each cell speaks its own line and hotel, so the heading beside them is only for the eye. */}
      <Text weight="semibold" tone="muted" className={LABEL_COLUMN} aria-hidden>
        {line.label}
      </Text>
      {line.cells.map((cell) => (
        <DeskCell
          key={cell.hotelId}
          hotelName={names.get(cell.hotelId) ?? ""}
          label={line.label}
          cell={cell}
        />
      ))}
    </Row>
  );
}

/**
 * Two to four hotels side by side from 768 (Portal-Compare): one paper card as a table, each hotel headed
 * by its picture, its name and the next step, and the best on each line in deep peacock with a tick.
 */
export function CompareDesk({ items, covers, lines, enquiries, canAsk }: ComparePageProps) {
  const names = new Map(items.map((item) => [item.id, item.name]));
  return (
    <Card tone="paper" className="rounded-3xl md:px-4 md:pb-4 md:pt-6" testID="compare-card">
      <Row gap={0} align="stretch">
        <View className={cn(LABEL_COLUMN, "justify-end pb-3.5")}>
          <Text tone="muted" className="text-md">
            {`Green marks the best of the ${countWord(items.length)} on that line.`}
          </Text>
        </View>
        {items.map((item) => (
          <HotelColumnHeading
            key={item.id}
            item={item}
            covers={covers}
            enquiries={enquiries}
            canAsk={canAsk}
          />
        ))}
      </Row>
      {lines.map((line) => (
        <DeskLine key={line.key} line={line} names={names} />
      ))}
    </Card>
  );
}
