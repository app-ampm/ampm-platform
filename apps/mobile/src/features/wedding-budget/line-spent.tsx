import { useState } from "react";
import { View } from "react-native";

import { useCostEntries } from "@ampm/api-client";
import { formatDay, overspend, type CostEntry, type CostEntryList, type Money } from "@ampm/core";
import { Button, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { costText } from "./budget.format";
import { RemoveSpentSheet } from "./remove-spent-sheet";
import { SpentSheet } from "./spent-sheet";
import type { LineRights } from "./use-budget-permissions";

const TITLE = "What we’ve spent";

interface EntryRowProps {
  readonly entry: CostEntry;
  /** Left out for a reader who only writes costs down. */
  readonly onChange: (() => void) | undefined;
  readonly onRemove: () => void;
}

function EntryButtons({ entry, onChange, onRemove }: EntryRowProps) {
  if (!onChange) return null;
  const { id, description } = entry;
  return (
    <Row gap={1}>
      <Button
        variant="ghost"
        size="sm"
        icon="edit"
        onPress={onChange}
        accessibilityLabel={`Put right ${description}`}
        testID={`spent-${id}-change`}
      />
      <Button
        variant="ghost"
        size="sm"
        icon="trash"
        onPress={onRemove}
        accessibilityLabel={`Take off ${description}`}
        testID={`spent-${id}-remove`}
      />
    </Row>
  );
}

/** "20 Oct 2026", or "20 Oct 2026, on invoice MF-118" for a cost that a supplier's bill put here. */
const daySpent = ({ incurredAt, invoiceNumber }: CostEntry): string =>
  invoiceNumber ? `${formatDay(incurredAt)}, on invoice ${invoiceNumber}` : formatDay(incurredAt);

function EntryRow(row: EntryRowProps) {
  const { id, description, amount, by, invoiceNumber } = row.entry;
  return (
    <Row
      gap={2}
      align="start"
      justify="between"
      className="border-t border-subtle py-3"
      testID={`spent-${id}`}
    >
      <Stack className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {description}
        </Text>
        <Text className="text-md tabular-nums">{costText(amount)}</Text>
        <Text tone="muted" className="text-sm">
          {by ? `${daySpent(row.entry)}, by ${by}` : daySpent(row.entry)}
        </Text>
      </Stack>
      {/* One that a bill put here follows the bill, and is put right there. */}
      {invoiceNumber === null ? <EntryButtons {...row} /> : null}
    </Row>
  );
}

interface TotalProps {
  readonly total: Money;
  /** What the line is expected to cost AMPM: null while nobody has said, undefined until it is known. */
  readonly cost: Money | null | undefined;
}

function expectedWords({ total, cost }: TotalProps): string {
  if (!cost) return "Nobody has said what it should cost.";
  const over = overspend({ cost, spent: total });
  return over
    ? `${costText(over)} more than the ${costText(cost)} expected.`
    : `Of ${costText(cost)} expected.`;
}

/** What it has come to, beside what it was expected to. */
function Total({ total, cost }: TotalProps) {
  const isOver = cost ? total.minor > cost.minor : false;
  return (
    <Stack testID="budget-line-spent-total">
      <Text variant="stat" accessibilityRole="text" className="text-3xl tabular-nums">
        {costText(total)}
      </Text>
      {cost === undefined ? null : (
        <Text
          tone={isOver ? "accent" : "muted"}
          weight={isOver ? "semibold" : "normal"}
          className="text-sm"
        >
          {expectedWords({ total, cost })}
        </Text>
      )}
    </Stack>
  );
}

interface EntriesProps extends Pick<TotalProps, "cost"> {
  /** Undefined until they are here. */
  readonly costs: CostEntryList | undefined;
  readonly rights: Pick<LineRights, "canAddSpent" | "canCorrectSpent">;
  /** Opens the sheet that writes one down, or puts this one right. */
  readonly onChange: (target: CostEntry | "new") => void;
  readonly onRemove: (entry: CostEntry) => void;
}

function Entries({ costs, cost, rights, onChange, onRemove }: EntriesProps) {
  if (!costs) return <Skeleton className="h-16 w-full" />;
  const { items, total } = costs;
  return (
    <>
      {items.length > 0 ? (
        <Total total={total} cost={cost} />
      ) : (
        <Text tone="muted" className="text-md">
          Nothing yet. Each cost is written down here as it comes in.
        </Text>
      )}
      <View>
        {items.map((entry) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            onChange={rights.canCorrectSpent ? () => onChange(entry) : undefined}
            onRemove={() => onRemove(entry)}
          />
        ))}
      </View>
      {rights.canAddSpent ? (
        <Button variant="secondary" fullWidth onPress={() => onChange("new")} testID="spent-add">
          Write down a cost
        </Button>
      ) : null}
    </>
  );
}

export interface LineSpentProps extends Pick<EntriesProps, "cost" | "rights"> {
  readonly projectId: string;
  readonly lineId: string;
}

/**
 * What AMPM has spent on a line, cost by cost (TW-37, D-324), and whether that has gone past what it was
 * expected to come to. Whoever works on the line writes one down; only Finance and the Super Admin put one
 * right or take it off. One that a supplier's invoice put here follows that invoice (D-325).
 *
 *   <LineSpent projectId={wedding.id} lineId={line.id} cost={cost} rights={rights} />
 */
export function LineSpent({ projectId, lineId, cost, rights }: LineSpentProps) {
  const costs = useCostEntries(projectId, lineId);
  const [target, setTarget] = useState<CostEntry | "new" | null>(null);
  const [removing, setRemoving] = useState<CostEntry | null>(null);
  if (costs.isError) {
    return <SectionError title={TITLE} error={costs.error} onRetry={() => void costs.refetch()} />;
  }
  const line = { projectId, lineId };
  return (
    <>
      <Stack gap={3} testID="budget-line-spent">
        <Text variant="subheading">{TITLE}</Text>
        <Entries
          costs={costs.data}
          cost={cost}
          rights={rights}
          onChange={setTarget}
          onRemove={setRemoving}
        />
      </Stack>
      <SpentSheet {...line} target={target} onClose={() => setTarget(null)} />
      <RemoveSpentSheet {...line} entry={removing} onClose={() => setRemoving(null)} />
    </>
  );
}
