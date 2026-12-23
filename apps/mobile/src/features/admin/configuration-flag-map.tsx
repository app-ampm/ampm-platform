import { useState } from "react";
import { View } from "react-native";

import { Button, Input, Stack, Text, Toggle } from "@ampm/ui";

import { configOptionLabel, type ConfigEditField, type ConfigFlagRow } from "./configuration.edit";

interface FlagRowProps {
  readonly row: ConfigFlagRow;
  readonly onToggle: (name: string, enabled: boolean) => void;
  readonly onRemove: (name: string) => void;
}

/** One feature on trial: its name, a switch, and a button that takes it off the list. */
function FlagRow({ row, onToggle, onRemove }: FlagRowProps) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1">
        <Toggle
          label={row.name}
          value={row.enabled}
          onValueChange={(next) => onToggle(row.name, next)}
          testID={`config-flag-${row.name}`}
        />
      </View>
      <Button
        variant="ghost"
        size="sm"
        accessibilityLabel={`Remove ${row.name}`}
        onPress={() => onRemove(row.name)}
        testID={`config-flag-remove-${row.name}`}
      >
        Remove
      </Button>
    </View>
  );
}

/** The name and the Add button for a new feature; its own draft so the list's stays clean. */
function AddFlagInput({ onAdd }: { readonly onAdd: (name: string) => boolean }) {
  const [name, setName] = useState("");
  const add = (): void => {
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    // Clear the field only when the flag was actually added; a rejected duplicate keeps its name, so a
    // no-op never looks like a successful add.
    if (onAdd(trimmed)) setName("");
  };
  return (
    <View className="flex-row items-end gap-2">
      <View className="flex-1">
        <Input
          label="New feature"
          value={name}
          onChangeText={setName}
          placeholder="e.g. beta_checkout"
          autoCapitalize="none"
          testID="config-flag-name"
        />
      </View>
      <Button variant="secondary" onPress={add} testID="config-flag-add">
        Add
      </Button>
    </View>
  );
}

export interface ConfigurationFlagMapProps {
  /** Its `options` are the features AMPM knows by name, each with its `optionHelp`. */
  readonly field: ConfigEditField;
  readonly rows: readonly ConfigFlagRow[];
  readonly onChange: (rows: readonly ConfigFlagRow[]) => void;
}

/**
 * A configuration value that is a record of named on/off switches. Those AMPM knows are always there in words, off
 * until somebody switches them on, so nobody has to know how one is spelled (D-344); any other is added by its name.
 *
 *   <ConfigurationFlagMap field={field} rows={rows} onChange={setRows} />
 */
export function ConfigurationFlagMap({ field, rows, onChange }: ConfigurationFlagMapProps) {
  const known = field.options ?? [];
  const others = rows.filter(({ name }) => !known.includes(name));
  const has = (name: string): boolean => rows.some((row) => row.name === name);
  const toggle = (name: string, enabled: boolean): void =>
    onChange(
      has(name)
        ? rows.map((row) => (row.name === name ? { ...row, enabled } : row))
        : [...rows, { name, enabled }],
    );
  const add = (name: string): boolean => {
    if (has(name)) return false;
    onChange([...rows, { name, enabled: true }]);
    return true;
  };
  return (
    <Stack gap={3}>
      <Text variant="label">{field.label}</Text>
      {known.map((name) => (
        <Toggle
          key={name}
          label={configOptionLabel(name)}
          description={field.optionHelp?.[name]}
          value={rows.some((row) => row.name === name && row.enabled)}
          onValueChange={(next) => toggle(name, next)}
          testID={`config-flag-${name}`}
        />
      ))}
      {others.map((row) => (
        <FlagRow
          key={row.name}
          row={row}
          onToggle={toggle}
          onRemove={(name) => onChange(rows.filter((one) => one.name !== name))}
        />
      ))}
      <AddFlagInput onAdd={add} />
    </Stack>
  );
}
