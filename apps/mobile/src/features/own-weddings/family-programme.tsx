import { View } from "react-native";

import { spokenTime, type ClientFunctionDetail } from "@ampm/core";
import { Text } from "@ampm/ui";

type Line = ClientFunctionDetail["programme"][number];

/** When it starts, large in gold, until when, and what it is. */
function ProgrammeLine({ line }: { readonly line: Line }) {
  const { startTime, endTime, title, description } = line;
  const from = spokenTime(startTime);
  const until = endTime === null ? null : `to ${spokenTime(endTime)}`;
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={[[from, until].filter(Boolean).join(" "), title, description]
        .filter(Boolean)
        .join(", ")}
      className="flex-row gap-4 border-t border-subtle py-3.5 md:gap-7"
      testID={`programme-line-${line.id}`}
    >
      <View className="w-28 shrink-0">
        <Text
          variant="heading"
          accessibilityRole="none"
          tone="accent"
          className="text-2xl md:text-3xl"
        >
          {from}
        </Text>
        {until ? (
          <Text tone="muted" className="text-sm">
            {until}
          </Text>
        ) : null}
      </View>
      <View className="min-w-0 flex-1 pt-1 md:pt-1.5">
        <Text weight="semibold" tone="primary" className="text-md">
          {title}
        </Text>
        {description ? <Text className="text-md">{description}</Text> : null}
      </View>
    </View>
  );
}

/**
 * How a function goes, from its first line to its last (CP-23, AFunction), of what AMPM has shared with the family.
 *
 *   <FamilyProgramme programme={fn.programme} />
 */
export function FamilyProgramme({ programme }: Pick<ClientFunctionDetail, "programme">) {
  if (programme.length === 0) {
    return <Text tone="muted">The timings show here once they’re settled.</Text>;
  }
  return (
    <View role="list" className="border-b border-subtle" testID="family-programme">
      {programme.map((line) => (
        <ProgrammeLine key={line.id} line={line} />
      ))}
    </View>
  );
}
