import { View } from "react-native";

import { Sheet, Stack, Text } from "@ampm/ui";

import {
  configDescription,
  configLabel,
  type ConfigEntry,
  type StoredLine,
} from "./configuration.format";
import { ruleLines, ruleName } from "./rules";
import { asRecord } from "./rules.values";

/** One stored value written out in full: a list line by line, anything else as it reads. */
function StoredValue({
  name,
  lines,
}: {
  readonly name: string;
  readonly lines: readonly StoredLine[];
}) {
  return (
    <View className="gap-0.5">
      <Text tone="muted" weight="semibold" className="text-md">
        {name}
      </Text>
      {lines.map(({ name: line, detail }, index) => (
        <View key={`${index}-${line}`} className={detail ? "pb-2" : ""}>
          <Text weight="bold">{line}</Text>
          {detail ? <Text className="text-md">{detail}</Text> : null}
        </View>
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
      testID="configuration-detail"
    >
      {entry ? (
        <Stack gap={4}>
          {description ? <Text tone="muted">{description}</Text> : null}
          {fields.length > 0 ? (
            fields.map(([path, value]) => (
              <StoredValue
                key={path}
                name={ruleName(entry.key, path)}
                lines={ruleLines(entry.key, path, value)}
              />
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
