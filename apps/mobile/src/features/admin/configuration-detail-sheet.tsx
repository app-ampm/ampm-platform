import { View } from "react-native";

import { Sheet, Stack, Text } from "@ampm/ui";

import {
  configDescription,
  configLabel,
  formatConfigScalar,
  type ConfigEntry,
} from "./configuration.format";
import { ruleName } from "./rules";
import { asRecord } from "./rules.values";

/** One stored value written out in full: a list line by line, anything else as it reads. */
function StoredValue({ name, value }: { readonly name: string; readonly value: unknown }) {
  const lines = Array.isArray(value) ? value.map(formatConfigScalar) : [formatConfigScalar(value)];
  return (
    <View className="gap-0.5">
      <Text tone="muted" weight="semibold" className="text-md">
        {name}
      </Text>
      {(lines.length > 0 ? lines : ["None"]).map((line, index) => (
        <Text key={`${index}-${line}`} weight="bold">
          {line}
        </Text>
      ))}
    </View>
  );
}

export interface ConfigurationDetailSheetProps {
  readonly entry: ConfigEntry | null;
  readonly onClose: () => void;
}

/**
 * One stored setting in full, for a reader who can't change it, and for the few settings with no form of
 * their own: what it decides and everything it holds. The server refuses a change from anyone but the
 * Super Admin either way.
 *
 *   <ConfigurationDetailSheet entry={reading} onClose={close} />
 */
export function ConfigurationDetailSheet({ entry, onClose }: ConfigurationDetailSheetProps) {
  const description = entry ? configDescription(entry.key) : "";
  const fields = Object.entries(asRecord(entry?.value));
  return (
    <Sheet
      open={entry !== null}
      onClose={onClose}
      title={entry ? configLabel(entry.key) : "Rule"}
      size="full"
      testID="configuration-detail"
    >
      {entry ? (
        <Stack gap={4}>
          {description ? <Text tone="muted">{description}</Text> : null}
          {fields.length > 0 ? (
            fields.map(([path, value]) => (
              <StoredValue key={path} name={ruleName(entry.key, path)} value={value} />
            ))
          ) : (
            <View className="rounded bg-surface-inset p-3.5">
              <Text>Nothing is set here.</Text>
            </View>
          )}
        </Stack>
      ) : null}
    </Sheet>
  );
}
