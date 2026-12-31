import { useState } from "react";

import { useGivenNumbers } from "@ampm/api-client";
import type { FunctionGivenNumbers } from "@ampm/core";
import {
  Button,
  DataTable,
  Section,
  Stack,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";
import { View } from "react-native";

import { PartGate } from "@/components/part-gate";
import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";
import { functionWhenWords } from "@/features/guests/headcount.format";

import { GiveButton } from "./give-button";
import { GiveNumbersSheet } from "./give-numbers-sheet";
import { givenWords, numbersStanding } from "./given-numbers.format";
import { useKeepNumbers } from "./use-keep-numbers";
import { useNumbersPermissions } from "./use-numbers-permissions";

const TITLE = "What the hotel was told";

type Column = DataTableColumn<FunctionGivenNumbers>;

/** How that stands by now, and what has changed number by number. */
function SinceCell({ fn }: { readonly fn: FunctionGivenNumbers }) {
  const { tone, label, detail } = numbersStanding(fn);
  return (
    <Stack gap={1} align="start">
      <StatusMark {...{ tone, label }} />
      {detail ? (
        <Text tone="muted" className="text-sm">
          {detail}
        </Text>
      ) : null}
    </Stack>
  );
}

/** What they were told, and under it when and whom. */
function ToldCell({ given: [last] }: Pick<FunctionGivenNumbers, "given">) {
  if (!last) return <Text className="text-md">Not yet</Text>;
  return (
    <Stack>
      <Text className="text-md tabular-nums">{last.plates.guests}</Text>
      <Text tone="muted" className="text-sm">
        {givenWords(last, new Date())}
      </Text>
    </Stack>
  );
}

const COLUMNS: readonly Column[] = [
  {
    key: "function",
    header: "Function",
    width: 130,
    grow: true,
    render: (fn) => (
      <View testID={`given-${fn.id}`}>
        <Text weight="semibold" tone="primary" className="text-md">
          {fn.name}
        </Text>
        <Text tone="muted" className="text-sm">
          {functionWhenWords(fn)}
        </Text>
      </View>
    ),
  },
  { key: "told", header: "Told", width: 190, render: (fn) => <ToldCell given={fn.given} /> },
  {
    key: "now",
    header: "Coming now",
    width: 110,
    render: ({ now }) => <Text className="text-md tabular-nums">{now.guests}</Text>,
  },
  { key: "since", header: "Since then", width: 190, render: (fn) => <SinceCell fn={fn} /> },
];

/** From 1280 there is room for what has changed in one line. */
const ROOMY: Readonly<Record<string, number>> = { told: 220, now: 130, since: 270 };
const ROOMY_COLUMNS = COLUMNS.map((column) => ({
  ...column,
  width: ROOMY[column.key] ?? column.width,
}));

interface ColumnsOf {
  readonly isRoomy: boolean;
  readonly onGive: ((fn: FunctionGivenNumbers) => void) | undefined;
}

/** With the way to give new ones, for whoever may. */
const columnsFor = ({ isRoomy, onGive }: ColumnsOf): readonly Column[] => {
  const columns = isRoomy ? ROOMY_COLUMNS : COLUMNS;
  return onGive
    ? [
        ...columns,
        {
          key: "give",
          header: "",
          width: 160,
          holdsControl: () => true,
          render: (fn) => <GiveButton look="link" fn={fn} onPress={() => onGive(fn)} />,
        },
      ]
    : columns;
};

/** The Excel file for the hotel, where the app can save one. */
function FileButton({ projectId }: { readonly projectId: string }) {
  const { keep, isKeeping } = useKeepNumbers(projectId);
  return (
    <Button variant="link" size="sm" loading={isKeeping} onPress={keep} testID="given-file">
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
  const isRoomy = useLayoutAt("xl");
  const [asked, setAsked] = useState<FunctionGivenNumbers | null>(null);
  const isAnyGiven = functions.some(({ given }) => given.length > 0);
  return (
    <Section
      title={TITLE}
      trailing={isAnyGiven && CAN_SAVE_FILES ? <FileButton projectId={projectId} /> : undefined}
      testID="given-numbers"
    >
      <TablePanel>
        <DataTable
          columns={columnsFor({ isRoomy, onGive: canGive ? setAsked : undefined })}
          rows={functions}
          keyExtractor={({ id }) => id}
        />
      </TablePanel>
      <Text tone="muted" className="text-md">
        What you give stays as it is. When the guests’ answers change, you see the difference here.
        {isAnyGiven && !CAN_SAVE_FILES ? " To download the file, open AMPM in a browser." : null}
      </Text>
      <GiveNumbersSheet projectId={projectId} target={asked} onClose={() => setAsked(null)} />
    </Section>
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
