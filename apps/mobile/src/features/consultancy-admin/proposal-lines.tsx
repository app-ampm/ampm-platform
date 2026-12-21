import { useState } from "react";
import { View } from "react-native";

import { cn, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { lineToInput, type LineDraft } from "./proposal-draft";
import { ProposalLineEditor } from "./proposal-line-editor";
import { LINE_COLUMN, ProposalLineRow } from "./proposal-line-row";
import type { ProposalDraftState } from "./use-proposal-draft";

export interface ProposalLinesProps {
  readonly lines: ProposalDraftState["lines"];
  /** Over the amounts the client pays: "Ananya pays". */
  readonly payer: string;
  readonly isDisabled: boolean;
}

/** What each column of the rows is, where there is room for columns. */
function ColumnNames({ payer }: Pick<ProposalLinesProps, "payer">) {
  const name = "text-sm";
  return (
    <Row gap={3} className="pb-2">
      <Text weight="semibold" tone="muted" className={cn("min-w-0 flex-1", name)}>
        Line
      </Text>
      <Text weight="semibold" tone="muted" align="right" className={cn(LINE_COLUMN.count, name)}>
        Count
      </Text>
      <Text weight="semibold" tone="muted" align="right" className={cn(LINE_COLUMN.each, name)}>
        Each
      </Text>
      <Text weight="semibold" tone="muted" align="right" className={cn(LINE_COLUMN.total, name)}>
        {payer}
      </Text>
      <Row gap={0} className={LINE_COLUMN.edit} />
    </Row>
  );
}

/** Which lines read as rows: the saved ones at first, then whichever the team folds. */
function useFolded(items: readonly LineDraft[]) {
  const [folded, setFolded] = useState<ReadonlySet<number>>(
    () => new Set(items.map((line) => line.key)),
  );
  return {
    has: (key: number): boolean => folded.has(key),
    fold: (key: number): void => setFolded((keys) => new Set(keys).add(key)),
    unfold: (key: number): void =>
      setFolded((keys) => new Set([...keys].filter((other) => other !== key))),
  };
}

/**
 * The proposal's lines as a table (Admin-Proposal): a saved line is a row that reads as it will cost,
 * and opens to its fields with the pencil; a new one starts open, and folds once it is whole.
 */
export function ProposalLines({ lines, payer, isDisabled }: ProposalLinesProps) {
  const isWide = useLayoutAt("md");
  const folded = useFolded(lines.items);
  const isRow = (line: LineDraft): boolean => folded.has(line.key) && line.clientVisible === true;
  if (lines.items.length === 0) return null;
  return (
    <Stack gap={0}>
      {isWide && lines.items.some(isRow) ? <ColumnNames payer={payer} /> : null}
      {lines.items.map((line, index) => {
        const whole = lineToInput(line);
        const position = index + 1;
        return (
          <View key={line.key} className={isRow(line) ? undefined : "py-1.5"}>
            {whole && folded.has(line.key) ? (
              <ProposalLineRow
                position={position}
                line={whole}
                isDisabled={isDisabled}
                onEdit={() => folded.unfold(line.key)}
              />
            ) : (
              <ProposalLineEditor
                position={position}
                line={line}
                payer={payer}
                isDisabled={isDisabled}
                onDone={whole ? () => folded.fold(line.key) : undefined}
                onRemove={() => lines.remove(line.key)}
                onChange={(patch) => lines.update(line.key, patch)}
              />
            )}
          </View>
        );
      })}
    </Stack>
  );
}
