import { useState } from "react";

import { useGivenNumbers } from "@ampm/api-client";
import type { FunctionGivenNumbers } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";
import { functionWhenWords } from "@/features/guests/headcount.format";

import { GiveButton } from "./give-button";
import { GiveNumbersSheet } from "./give-numbers-sheet";
import { givenWords, numbersStanding } from "./given-numbers.format";
import { useKeepNumbers } from "./use-keep-numbers";
import { useNumbersPermissions } from "./use-numbers-permissions";

const TITLE = "Numbers for the hotel";

interface FunctionRowProps {
  readonly fn: FunctionGivenNumbers;
  readonly isFirst: boolean;
  /** Undefined for whoever may not give any. */
  readonly onGive: (() => void) | undefined;
}

/** One function: what was given and when, how that stands by now, and the way to give new ones. */
function FunctionRow({ fn, isFirst, onGive }: FunctionRowProps) {
  const [last] = fn.given;
  const { tone, label, detail } = numbersStanding(fn);
  return (
    <View
      role="listitem"
      className={isFirst ? "pb-3" : "border-t border-subtle py-3"}
      testID={`given-${fn.id}`}
    >
      <Row gap={3} wrap justify="between">
        <Stack gap={1} className="min-w-48 flex-1">
          <Row gap={2.5} wrap>
            <Text weight="bold">{fn.name}</Text>
            <StatusChip {...{ tone, label }} />
          </Row>
          <Text tone="muted" className="text-md">
            {last ? givenWords(last, new Date()) : functionWhenWords(fn)}
          </Text>
          {detail ? <Text className="text-md">{detail}</Text> : null}
        </Stack>
        {onGive ? <GiveButton fn={fn} onPress={onGive} /> : null}
      </Row>
    </View>
  );
}

/** The Excel file for the hotel, where the app can save one. */
function FileButton({ projectId }: { readonly projectId: string }) {
  const { keep, isKeeping } = useKeepNumbers(projectId);
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="download"
      loading={isKeeping}
      onPress={keep}
      testID="given-file"
    >
      Download for Excel
    </Button>
  );
}

interface NumbersProps {
  readonly projectId: string;
  readonly functions: readonly FunctionGivenNumbers[];
}

function Numbers({ projectId, functions }: NumbersProps) {
  const { canGive } = useNumbersPermissions();
  const [asked, setAsked] = useState<FunctionGivenNumbers | null>(null);
  const isAnyGiven = functions.some(({ given }) => given.length > 0);
  return (
    <Panel
      title={TITLE}
      trailing={isAnyGiven && CAN_SAVE_FILES ? <FileButton projectId={projectId} /> : undefined}
      testID="given-numbers"
    >
      <Text tone="muted" className="text-md">
        What you give stays as it is. When the guests’ answers change, you see the difference here.
        {isAnyGiven && !CAN_SAVE_FILES ? " To download the file, open AMPM in a browser." : null}
      </Text>
      <Stack gap={0} role="list">
        {functions.map((fn, index) => (
          <FunctionRow
            key={fn.id}
            fn={fn}
            isFirst={index === 0}
            onGive={canGive ? () => setAsked(fn) : undefined}
          />
        ))}
      </Stack>
      <GiveNumbersSheet projectId={projectId} target={asked} onClose={() => setAsked(null)} />
    </Panel>
  );
}

/**
 * What the hotel was told to cook for at each function of a wedding, and what has changed since (AC-09.6, D-381), on the
 * headcount page. Nothing for whoever may not read headcounts, and while there is no function.
 *
 *   <GivenNumbersPanel projectId={projectId} />
 */
export function GivenNumbersPanel({ projectId }: Pick<NumbersProps, "projectId">) {
  const { canRead } = useNumbersPermissions();
  const numbers = useGivenNumbers(projectId, { enabled: canRead });
  if (!canRead) return null;
  return (
    <PartGate title={TITLE} query={numbers} testID="given-numbers">
      {({ functions }) =>
        functions.length === 0 ? null : <Numbers projectId={projectId} functions={functions} />
      }
    </PartGate>
  );
}
