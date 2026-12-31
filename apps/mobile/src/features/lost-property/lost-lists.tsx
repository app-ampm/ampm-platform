import type { ReactNode } from "react";

import { formatNearDay, type DayFunction, type LostItem } from "@ampm/core";
import { Section, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { WaitingWords } from "@/components/waiting-words";
import { RowEnd } from "@/features/wedding-day/row-end";

import { itemSummary, placeWords, settledOn } from "./lost-property.format";

export interface LostListProps {
  readonly items: readonly LostItem[];
  readonly functions: readonly DayFunction[];
  readonly onOpen: (itemId: string) => void;
}

interface ItemRowProps extends Omit<LostListProps, "items"> {
  readonly item: LostItem;
  readonly detail: string;
  readonly end: ReactNode;
}

const ItemRow = ({ item, functions, detail, end, onOpen }: ItemRowProps) => (
  <PhoneRow
    title={item.what}
    detail={detail}
    trailing={end}
    press={{ onPress: () => onOpen(item.id) }}
    label={itemSummary(item, functions)}
    testID={`lost-${item.id}`}
  />
);

/** Whose it is, in gold while nobody knows, over the day it was found. */
function WhoseEnd({ item: { owner, foundOn } }: Pick<ItemRowProps, "item">) {
  const mark = owner ? (
    <Text weight="medium" className="text-right text-sm">
      {`For ${owner.name}`}
    </Text>
  ) : (
    <WaitingWords>Nobody knows whose</WaitingWords>
  );
  return <RowEnd mark={mark} below={formatNearDay(foundOn, new Date())} />;
}

/**
 * What was found and is still to be given back (ALostFound); a press puts one on the page beside it.
 *
 *   <OpenItems items={open} functions={functions} onOpen={choose} />
 */
export function OpenItems({ items, ...rest }: LostListProps) {
  if (items.length === 0) return null;
  return (
    <Section title="To give back" testID="lost-open">
      <RowList>
        {items.map((item) => (
          <ItemRow
            key={item.id}
            {...{ item, ...rest }}
            detail={[placeWords(item, rest.functions), item.keptAt && `Kept: ${item.keptAt}`]
              .filter(Boolean)
              .join(". ")}
            end={<WhoseEnd item={item} />}
          />
        ))}
      </RowList>
    </Section>
  );
}

/** To whom it went, or what became of it. */
function SettledEnd({ item }: Pick<ItemRowProps, "item">) {
  const { owner, outcome } = item;
  if (outcome === null) {
    const to = owner ? `To ${owner.name}` : undefined;
    return <RowEnd mark={<StatusMark tone="success" label="Given back" />} below={to} />;
  }
  const mark = (
    <Text weight="medium" numberOfLines={2} className="text-right text-sm">
      {outcome}
    </Text>
  );
  return <RowEnd mark={mark} below={settledOn(item) ?? undefined} />;
}

/**
 * What was given back or went elsewhere, the last first (ALostFound); a press shows all of it.
 *
 *   <SettledItems items={settled} functions={functions} onOpen={choose} />
 */
export function SettledItems({ items, ...rest }: LostListProps) {
  if (items.length === 0) return null;
  return (
    <Section title="Settled" testID="lost-settled">
      <RowList>
        {items.map((item) => (
          <ItemRow
            key={item.id}
            {...{ item, ...rest }}
            detail={placeWords(item, rest.functions)}
            end={<SettledEnd item={item} />}
          />
        ))}
      </RowList>
    </Section>
  );
}
