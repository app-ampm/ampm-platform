import { View } from "react-native";

import { FilterChip, Input, Select, Stack, Text, Toggle } from "@ampm/ui";

import {
  configOptionLabel,
  type ConfigDraft,
  type ConfigDraftValue,
  type ConfigEditField,
  type ConfigFlagRow,
  type ConfigValidation,
} from "./configuration.edit";
import { ConfigurationFlagMap } from "./configuration-flag-map";

/*
 * The configuration editor's field controls, one per field kind: a whole-number input, an on/off switch,
 * a set of chips, a single choice, and a text. The map of named flags has a file of its own.
 */

/** Sets one field's draft value. */
export type SetField = (path: string, value: ConfigDraftValue) => void;

function stringsOf(value: ConfigDraftValue | undefined): readonly string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function flagRowsOf(value: ConfigDraftValue | undefined): readonly ConfigFlagRow[] {
  return Array.isArray(value)
    ? value.filter((item): item is ConfigFlagRow => typeof item === "object" && item !== null)
    : [];
}

interface EnumSetFieldProps {
  readonly field: ConfigEditField;
  readonly value: readonly string[];
  readonly setField: SetField;
}

/** A configuration value that is a set of fixed options, chosen with chips. */
function EnumSetField({ field, value, setField }: EnumSetFieldProps) {
  const toggle = (option: string): void =>
    setField(
      field.path,
      value.includes(option) ? value.filter((item) => item !== option) : [...value, option],
    );
  return (
    <Stack gap={2}>
      <Text variant="label">{field.label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {(field.options ?? []).map((option) => (
          <FilterChip
            key={option}
            kind="filter"
            label={configOptionLabel(option)}
            selected={value.includes(option)}
            onPress={() => toggle(option)}
            testID={`config-option-${option}`}
          />
        ))}
      </View>
      {field.help ? (
        <Text variant="caption" tone="muted">
          {field.help}
        </Text>
      ) : null}
    </Stack>
  );
}

interface FieldControlProps {
  readonly field: ConfigEditField;
  readonly draft: ConfigDraft;
  readonly validation: ConfigValidation;
  readonly setField: SetField;
}

/** A single choice among fixed options (the hotel form's mode), each with what it does. */
function ChoiceField({ field, draft, validation, setField }: FieldControlProps) {
  const value = draft[field.path];
  return (
    <Select
      label={field.label}
      value={typeof value === "string" && value !== "" ? value : null}
      options={(field.options ?? []).map((option) => ({
        value: option,
        label: configOptionLabel(option),
        description: field.optionHelp?.[option],
      }))}
      onChange={(next) => setField(field.path, next)}
      helpText={field.help}
      errorText={validation.fieldErrors[field.path]}
      sheetTitle={field.label}
      testID={`config-field-${field.path}`}
    />
  );
}

/** A number or a text: the input for its kind, with its help and its error. */
function TextualField({ field, draft, validation, setField }: FieldControlProps) {
  const value = draft[field.path];
  const isNumber = field.kind === "int";
  return (
    <Input
      label={field.label}
      value={typeof value === "string" ? value : ""}
      onChangeText={(next) => setField(field.path, next)}
      keyboardType={
        isNumber ? "number-pad" : field.keyboard === "email" ? "email-address" : "default"
      }
      autoCapitalize={isNumber || field.keyboard === "email" ? "none" : "sentences"}
      errorText={validation.fieldErrors[field.path]}
      helpText={field.help}
      testID={`config-field-${field.path}`}
    />
  );
}

/**
 * Renders one field by its kind: a switch, a number or a text input, a single choice, a chip set, or the
 * flag map.
 */
export function ConfigFieldControl(props: FieldControlProps) {
  const { field, draft, setField } = props;
  const value = draft[field.path];
  switch (field.kind) {
    case "boolean":
      return (
        <Toggle
          label={field.label}
          description={field.help}
          value={value === true}
          onValueChange={(next) => setField(field.path, next)}
          testID={`config-field-${field.path}`}
        />
      );
    case "int":
    case "text":
      return <TextualField {...props} />;
    case "choice":
      return <ChoiceField {...props} />;
    case "enumSet":
      return <EnumSetField field={field} value={stringsOf(value)} setField={setField} />;
    case "flagMap":
      return (
        <ConfigurationFlagMap
          field={field}
          rows={flagRowsOf(value)}
          onChange={(rows) => setField(field.path, rows)}
        />
      );
  }
}
