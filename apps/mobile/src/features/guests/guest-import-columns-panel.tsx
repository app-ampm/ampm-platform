import { View } from "react-native";

import type { GuestImportColumn } from "@ampm/core";
import { Callout, Section, Select, Stack, Text } from "@ampm/ui";

import { LEAVE_OUT, withChoice, type ColumnChoice } from "./guest-import-form";
import {
  columnOptions,
  neverTakenWords,
  samplesWords,
  type ColumnOption,
} from "./guest-import.format";
import type { OpenImportForm } from "./use-guest-import-form";

const NAME = "md:w-44 lg:w-48";
const CHOICE = "md:w-60 lg:w-64";

/** What the three parts of a row are, where they stand side by side. */
function Headings() {
  return (
    <View className="hidden pb-1 md:flex md:flex-row md:gap-4" aria-hidden>
      <Text tone="muted" className={`text-sm ${NAME}`}>
        In your file
      </Text>
      <Text tone="muted" className="flex-1 text-sm">
        First rows
      </Text>
      <Text tone="muted" className={`text-sm ${CHOICE}`}>
        What it is
      </Text>
    </View>
  );
}

interface ColumnRowProps {
  readonly column: GuestImportColumn;
  readonly choice: ColumnChoice;
  readonly options: readonly ColumnOption[];
  readonly onChoose: (choice: ColumnChoice) => void;
}

/** One column: its header, what its first people have in it, and what it is. */
function ColumnRow({ column, choice, options, onChoose }: ColumnRowProps) {
  const { index, header, kind } = column;
  return (
    <View
      role="listitem"
      className="gap-2 border-t border-subtle py-3.5 md:flex-row md:items-center md:gap-4"
      testID={`guest-import-column-${index}`}
    >
      <Text weight="semibold" tone="primary" className={`text-md ${NAME}`}>
        {header}
      </Text>
      <Text numberOfLines={2} className="min-w-0 text-md md:flex-1">
        {samplesWords(column)}
      </Text>
      {kind === "identity" ? (
        <Text tone="muted" className={`text-md ${CHOICE}`}>
          {neverTakenWords(header)}
        </Text>
      ) : (
        <Select
          label={`What “${header}” is`}
          hideLabel
          searchable
          searchLabel="Search what it can be"
          noMatchesLabel="Nothing by that name"
          options={options}
          value={choice}
          onChange={onChoose}
          helpText={
            kind === "private" && choice === LEAVE_OUT
              ? "Few people may read this, so we take it only if you say what it is."
              : undefined
          }
          className={CHOICE}
          testID={`guest-import-choice-${index}`}
        />
      )}
    </View>
  );
}

/** Which sheet of a workbook the guests are on, where more than one has people. */
function SheetPick({ form }: { readonly form: OpenImportForm }) {
  const { picked, file } = form.opened;
  if (file.sheets.length < 2) return null;
  return (
    <Select
      label="Sheet"
      sheetTitle="Which sheet?"
      options={file.sheets.map(({ index, name }) => ({
        value: String(index),
        label: name ?? `Sheet ${index + 1}`,
      }))}
      value={String(file.sheet)}
      onChange={(sheet) => void form.open(picked, Number(sheet))}
      disabled={form.isReading}
      errorText={form.refusal}
      className="md:w-72"
      testID="guest-import-sheet"
    />
  );
}

/**
 * The second step: what each column of the file is (AGuestImport). What a header says is chosen already; one of
 * identity numbers has nothing to choose, and one about allergies is left out until somebody says it is that.
 *
 *   <ImportColumnsPanel form={form} />
 */
export function ImportColumnsPanel({ form }: { readonly form: OpenImportForm }) {
  const { opened, draft, setDraft, hasNames } = form;
  const options = columnOptions(opened.file);
  return (
    <Section title="Match the columns" testID="guest-import-columns">
      <SheetPick form={form} />
      {hasNames ? null : (
        <Callout kind="warning" testID="guest-import-no-names">
          Say which column has the guests’ names.
        </Callout>
      )}
      <Stack gap={0}>
        <Headings />
        <View role="list" className="border-b border-subtle">
          {opened.file.columns.map((column) => (
            <ColumnRow
              key={column.index}
              column={column}
              choice={draft.choices[column.index] ?? LEAVE_OUT}
              options={options}
              onChoose={(choice) => setDraft(withChoice(draft, column.index, choice))}
            />
          ))}
        </View>
      </Stack>
    </Section>
  );
}
