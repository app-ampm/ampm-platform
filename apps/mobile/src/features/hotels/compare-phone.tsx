import { View } from "react-native";

import { countWord } from "@ampm/core";
import { Card, Row, Stack, Text, cn } from "@ampm/ui";

import { CompareAction } from "./compare-action";
import type { ComparePageProps } from "./compare-screen";
import { cellSpoken, type CompareCell, type CompareLine } from "./hotel-compare.format";
import { HotelArch } from "./hotel-photo";

/** The arches' size by how many stand side by side, so each leaves its neighbours room on a phone. */
const ARCH_WIDTH: Readonly<Record<number, number>> = { 2: 132, 3: 96, 4: 72 };

function ArchRow({ items, covers }: Pick<ComparePageProps, "items" | "covers">) {
  const width = ARCH_WIDTH[items.length] ?? 72;
  return (
    <Row gap={2} align="start">
      {items.map((item) => (
        <Stack key={item.id} gap={1.5} align="center" className="flex-1">
          <HotelArch
            hotel={{ ...item, coverUrl: item.coverUrl ?? covers.get(item.id) ?? null }}
            width={width}
            height={Math.round(width * 1.08)}
            edge="gold"
          />
          <Text weight="bold" className="text-center text-sm">
            {item.name}
          </Text>
        </Stack>
      ))}
    </Row>
  );
}

function PhoneCell({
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
      className={cn(
        "min-h-9 flex-1 items-center justify-center rounded-full px-1",
        // The card is paper already. Named here too, or NativeWind makes the cell again once it is best.
        cell.isBest ? "on-peacock bg-surface" : "on-paper",
      )}
    >
      <Text weight="extrabold" className="text-center text-md tabular-nums">
        {cell.text}
      </Text>
    </View>
  );
}

function PhoneLine({
  line,
  names,
  isFirst,
}: {
  readonly line: CompareLine;
  readonly names: ReadonlyMap<string, string>;
  readonly isFirst: boolean;
}) {
  return (
    <Stack gap={0} className={cn("py-2", !isFirst && "border-t border-subtle")}>
      {/* Each cell speaks its own line and hotel, so the heading over them is only for the eye. */}
      <Text variant="bodySmall" weight="semibold" tone="muted" className="text-center" aria-hidden>
        {line.label}
      </Text>
      <Row gap={1} align="stretch">
        {line.cells.map((cell) => (
          <PhoneCell
            key={cell.hotelId}
            hotelName={names.get(cell.hotelId) ?? ""}
            label={line.label}
            cell={cell}
          />
        ))}
      </Row>
    </Stack>
  );
}

/**
 * Two to four hotels side by side on a phone (App-Compare): their arches, one paper card with a line for
 * each thing worth weighing and the best of them on deep peacock, and the next step for each.
 */
export function ComparePhone({ items, covers, lines, enquiries, canAsk }: ComparePageProps) {
  const names = new Map(items.map((item) => [item.id, item.name]));
  return (
    <Stack gap={3.5} testID="compare-phone">
      <ArchRow items={items} covers={covers} />
      <Card tone="paper" padding="none" className="px-2.5 pb-2.5 pt-1.5" testID="compare-card">
        {lines.map((line, index) => (
          <PhoneLine key={line.key} line={line} names={names} isFirst={index === 0} />
        ))}
      </Card>
      {canAsk ? (
        <Row gap={2}>
          {items.map((item) => (
            <CompareAction key={item.id} item={item} enquiry={enquiries.get(item.id)} short />
          ))}
        </Row>
      ) : null}
      <Row gap={2} align="center" justify="center">
        <View className="h-3.5 w-5.5 rounded-full border border-highlight bg-highlight-deep" />
        <Text variant="caption" tone="muted">
          {`Best of the ${countWord(items.length)} on that line`}
        </Text>
      </Row>
    </Stack>
  );
}
