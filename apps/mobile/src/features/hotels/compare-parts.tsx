import { View } from "react-native";

import type { HotelCompareItem, HotelEnquiryClientView, SavedHotelView } from "@ampm/core";
import { cn, Icon, Text, Toggle } from "@ampm/ui";

import { cellSpoken, type CompareCell, type CompareGroup } from "./hotel-compare.format";

/** What both pages draw: the hotels, their lines, and what the client has already asked them. */
export interface ComparePageProps {
  readonly items: readonly HotelCompareItem[];
  /** The compare read carries neither pictures nor notes, so both come from the saved list. */
  readonly saved: ReadonlyMap<string, SavedHotelView>;
  readonly groups: readonly CompareGroup[];
  readonly enquiries: ReadonlyMap<string, HotelEnquiryClientView>;
  readonly guests: number | null;
  readonly canAsk: boolean;
  readonly differences: DifferencesProps;
  /** Opens the note of a hotel, by its saved entry's id. */
  readonly onEditNote: (entryId: string) => void;
}

interface DifferencesProps {
  readonly isOnly: boolean;
  readonly onChange: (isOnly: boolean) => void;
}

/** A hotel as its picture is drawn from: the saved list has the cover. */
export function picturedHotel(item: HotelCompareItem, saved: ComparePageProps["saved"]) {
  return { ...item, coverUrl: item.coverUrl ?? saved.get(item.id)?.hotel.coverUrl ?? null };
}

/** What a tick means, and the switch that leaves out the lines on which the hotels agree. */
export function CompareKey({ isOnly, onChange }: DifferencesProps) {
  return (
    <View className="gap-2">
      <View className="flex-row gap-2.5">
        <Icon name="check" size="sm" tone="accent" className="mt-0.5" />
        <Text variant="bodySmall" className="shrink">
          The best on each line. Old rates can’t win a tick.
        </Text>
      </View>
      <Toggle
        label="Only show differences"
        value={isOnly}
        onValueChange={onChange}
        className="flex-row-reverse"
        testID="compare-differences"
      />
    </View>
  );
}

const cellTone = ({ isBest, isOld, text }: CompareCell) => {
  if (isBest) return "primary";
  if (isOld) return "muted";
  return text === "Not given" ? "accent" : "body";
};

interface CompareValueProps {
  readonly hotelName: string;
  readonly label: string;
  readonly cell: CompareCell;
  /** `full` at a desk, where "₹18,000–24,000" has room. */
  readonly look: "full" | "short";
  readonly className?: string | undefined;
}

/** One hotel's answer on a line: the best with a tick and bold, an old rate grey. */
export function CompareValue({ hotelName, label, cell, look, className }: CompareValueProps) {
  return (
    <View
      accessible
      accessibilityLabel={cellSpoken(hotelName, label, cell)}
      className={cn("min-w-0 flex-1 flex-row items-center gap-1.5", className)}
    >
      {cell.isBest ? <Icon name="check" size="sm" tone="accent" /> : null}
      <Text
        {...(cell.isBest ? { weight: "bold" as const } : {})}
        tone={cellTone(cell)}
        className="shrink text-md tabular-nums"
      >
        {look === "full" ? cell.full : cell.text}
      </Text>
    </View>
  );
}

/** "Costs are ranges, not quotes." under everything. */
export function CompareFoot({ look }: Pick<CompareValueProps, "look">) {
  return (
    <Text variant="caption" tone="muted">
      {`${look === "short" ? "K is thousand and L is lakh. " : ""}Costs are ranges, not quotes. The hotel confirms prices for your dates.`}
    </Text>
  );
}
