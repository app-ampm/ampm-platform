import { Button, FilterChip, Input, Row, Stack, Text } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";

import type { NamedRecord } from "./wedding-form";

export interface ChosenRecordProps {
  /** The field's label: "Client", "Hotel". */
  readonly label: string;
  readonly name: string;
  /** Back to the search; left out for one that is fixed. */
  readonly onChange?: (() => void) | undefined;
  readonly testID: string;
}

/**
 * What a search field was answered with, and the way to choose another.
 *
 *   <ChosenRecord label="Hotel" name={hotel.name} onChange={clear} testID="wedding-hotel" />
 */
export function ChosenRecord({ label, name, onChange, testID }: ChosenRecordProps) {
  return (
    <Stack gap={1} testID={`${testID}-chosen`}>
      <Text weight="semibold" className="text-sm">
        {label}
      </Text>
      <Row gap={3} justify="between" align="center">
        <Text weight="semibold" className="min-w-0 flex-1">
          {name}
        </Text>
        {onChange ? (
          <Button
            variant="link"
            size="sm"
            onPress={onChange}
            accessibilityLabel={`Change the ${label.toLowerCase()}`}
            testID={`${testID}-change`}
          >
            Change
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}

export interface RecordSearchProps<T extends NamedRecord> {
  readonly label: string;
  readonly placeholder: string;
  readonly words: string;
  readonly onWords: (words: string) => void;
  /** What the words found; undefined while nothing has been asked, or no answer has come. */
  readonly found: readonly T[] | undefined;
  /** How a match reads while it is chosen; its name unless told otherwise. */
  readonly labelOf?: ((record: T) => string) | undefined;
  readonly onChoose: (record: T) => void;
  /** Asks again, when the search itself failed. */
  readonly onRetry: (() => void) | undefined;
  readonly noneFound: string;
  readonly helpText?: string | undefined;
  readonly errorText?: string | undefined;
  readonly required?: boolean | undefined;
  readonly inputRef?: ((node: FieldNode | null) => void) | undefined;
  readonly testID: string;
}

function Found<T extends NamedRecord>({
  found = [],
  labelOf = ({ name }) => name,
  onChoose,
  testID,
}: Pick<RecordSearchProps<T>, "found" | "labelOf" | "onChoose" | "testID">) {
  if (found.length === 0) return null;
  return (
    <Row gap={2} wrap testID={`${testID}-found`}>
      {found.map((record) => (
        <FilterChip
          key={record.id}
          label={labelOf(record)}
          onPress={() => onChoose(record)}
          testID={`${testID}-${record.id}`}
        />
      ))}
    </Row>
  );
}

/**
 * A field whose choices are too many to list, so it is searched, with the matches as chips to press.
 *
 *   <RecordSearch label="Client" words={words} onWords={setWords} found={clients.data?.items}
 *     onChoose={onClient} noneFound="No client by that name." … />
 */
export function RecordSearch<T extends NamedRecord>(props: RecordSearchProps<T>) {
  const { found, onRetry, testID } = props;
  return (
    <Stack gap={2.5}>
      <Input
        label={props.label}
        placeholder={props.placeholder}
        value={props.words}
        onChangeText={props.onWords}
        leadingIcon="search"
        look="field"
        autoCorrect={false}
        required={props.required}
        helpText={props.helpText}
        errorText={props.errorText}
        ref={props.inputRef}
        testID={`${testID}-search`}
      />
      {onRetry ? (
        <Row gap={3} align="center">
          <Text accessibilityLiveRegion="polite">The search didn’t work.</Text>
          <Button variant="secondary" size="sm" onPress={onRetry} testID={`${testID}-retry`}>
            Try again
          </Button>
        </Row>
      ) : null}
      {found?.length === 0 ? (
        <Text tone="muted" accessibilityLiveRegion="polite" className="text-md">
          {props.noneFound}
        </Text>
      ) : null}
      <Found found={found} labelOf={props.labelOf} onChoose={props.onChoose} testID={testID} />
    </Stack>
  );
}
