import { useState } from "react";

import { useGivenNumbers } from "@ampm/api-client";
import type { FunctionGivenNumbers } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { guestsWords } from "@/features/guests/guests.format";

import { GiveButton } from "./give-button";
import { GiveNumbersSheet } from "./give-numbers-sheet";
import { givenWords, numbersStanding } from "./given-numbers.format";
import { useNumbersPermissions } from "./use-numbers-permissions";

export interface FunctionGivenProps {
  readonly projectId: string;
  readonly functionId: string;
  /** Whether the wedding still takes changes; true unless its page knows better. */
  readonly isOpen?: boolean | undefined;
}

/**
 * What the hotel was told to cook for at one function, under how many come to it: on a menu's page and on the function's
 * own (AC-09.6, D-381). Nothing for whoever may not read headcounts, and until they are read.
 *
 *   <FunctionGiven projectId={wedding.id} functionId={menu.function.id} />
 */
export function FunctionGiven({ projectId, functionId, isOpen = true }: FunctionGivenProps) {
  const { canRead, canGive } = useNumbersPermissions();
  const { data } = useGivenNumbers(projectId, { enabled: canRead });
  const [asked, setAsked] = useState<FunctionGivenNumbers | null>(null);
  const fn = data?.functions.find(({ id }) => id === functionId);
  if (!fn) return null;
  const [last] = fn.given;
  const { tone, label, detail } = numbersStanding(fn);
  return (
    <Stack gap={2} className="border-t border-subtle pt-3" testID="function-given">
      <Row gap={2.5} wrap justify="between">
        <Text weight="semibold" tone="primary" className="text-md">
          Told to the hotel
        </Text>
        <StatusMark {...{ tone, label }} />
      </Row>
      {last ? (
        <Text tone="muted" className="text-md">
          {`${guestsWords(last.plates.guests)}, ${givenWords(last, new Date())}`}
        </Text>
      ) : null}
      {detail ? <Text className="text-md">{detail}</Text> : null}
      {canGive && isOpen ? (
        <Row>
          <GiveButton fn={fn} onPress={() => setAsked(fn)} />
        </Row>
      ) : null}
      <GiveNumbersSheet projectId={projectId} target={asked} onClose={() => setAsked(null)} />
    </Stack>
  );
}
