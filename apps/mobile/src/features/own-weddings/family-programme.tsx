import { View } from "react-native";

import { spokenTime, type ClientFunctionDetail } from "@ampm/core";
import { cn, Text } from "@ampm/ui";

type Line = ClientFunctionDetail["programme"][number];

function ProgrammeLine({ line, isFirst }: { readonly line: Line; readonly isFirst: boolean }) {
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
      className={cn("flex-row gap-3.5 py-3", isFirst ? "pt-0.5" : "border-t border-subtle")}
      testID={`programme-line-${line.id}`}
    >
      <View className="w-24 shrink-0">
        <Text weight="semibold" className="tabular-nums">
          {from}
        </Text>
        {until ? (
          <Text tone="muted" className="text-md tabular-nums">
            {until}
          </Text>
        ) : null}
      </View>
      <View className="min-w-0 flex-1">
        <Text weight="bold">{title}</Text>
        {description ? (
          <Text tone="muted" className="text-md">
            {description}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * How a function goes, from its first line to its last (CP-23, Portal-Function), of what AMPM has shared with
 * the family. It takes the colours of what it stands on: a paper card at a desk, the function's own sheet on a
 * phone.
 *
 *   <FamilyProgramme programme={fn.programme} />
 */
export function FamilyProgramme({ programme }: Pick<ClientFunctionDetail, "programme">) {
  if (programme.length === 0) {
    return <Text tone="muted">The timings show here once they’re settled.</Text>;
  }
  return (
    <View role="list" testID="family-programme">
      {programme.map((line, index) => (
        <ProgrammeLine key={line.id} line={line} isFirst={index === 0} />
      ))}
    </View>
  );
}
