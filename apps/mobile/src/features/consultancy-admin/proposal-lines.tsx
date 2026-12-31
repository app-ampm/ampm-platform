import { useState } from "react";
import { View } from "react-native";

import { capitalised } from "@ampm/core";
import { cn, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { lineToInput, type LineDraft } from "./proposal-draft";
import { ProposalLineEditor } from "./proposal-line-editor";
import { LINE_COLUMN, ProposalLineRow } from "./proposal-line-row";
import type { ProposalDraftState } from "./use-proposal-draft";

export interface ProposalLinesProps {
  readonly lines: ProposalDraftState["lines"];
  /** Over a line's amount as it is written: "Ananya pays". */
  readonly payer: string;
  /** Who sees the lines: "Ananya". */
  readonly callName: string;
  readonly isDisabled: boolean;
}

/** What each column of the rows is, where there is room for columns. */
function ColumnNames({ seenBy }: { readonly seenBy: string }) {
  const isDesk = useLayoutAt("lg");
  const names: ReadonlyArray<readonly [name: string, width: string]> = [
    ["For", "min-w-0 flex-1"],
    ["How many", LINE_COLUMN.count],
    ["Each", LINE_COLUMN.each],
    ["Amount", LINE_COLUMN.total],
    ...(isDesk ? ([[seenBy, LINE_COLUMN.seen]] as const) : []),
    ["", LINE_COLUMN.edit],
  ];
  return (
    <Row gap={3} className="pb-3">
      {names.map(([name, width]) => (
        <Text key={name} tone="muted" className={cn("text-sm", width)}>
          {name}
        </Text>
      ))}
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
 * The proposal's lines as a table (AProposalEdit): a saved line is a row that reads as it will cost,
 * and opens to its fields with "Edit"; a new one starts open, and folds once it is whole.
 */
export function ProposalLines({ lines, payer, callName, isDisabled }: ProposalLinesProps) {
  const isWide = useLayoutAt("md");
  const seenBy = capitalised(`${callName} sees it`);
  const folded = useFolded(lines.items);
  const isRow = (line: LineDraft): boolean => folded.has(line.key) && line.clientVisible === true;
  if (lines.items.length === 0)
    return <Text tone="muted">No line yet. Add one for each thing the price is made of.</Text>;
  return (
    <Stack gap={0}>
      {isWide && lines.items.some(isRow) ? <ColumnNames seenBy={seenBy} /> : null}
      {lines.items.map((line, index) => {
        const whole = lineToInput(line);
        const position = index + 1;
        return (
          <View key={line.key} className={isRow(line) ? undefined : "py-1.5"}>
            {whole && folded.has(line.key) ? (
              <ProposalLineRow
                position={position}
                line={whole}
                seenBy={seenBy}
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
