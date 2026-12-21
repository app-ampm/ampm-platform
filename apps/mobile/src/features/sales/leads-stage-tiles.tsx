import { Pressable, ScrollView, View } from "react-native";

import type { LeadStatus } from "@ampm/core";
import { cn, focusRingStyles, Text } from "@ampm/ui";

import { statusLabel } from "./sales.format";

export interface LeadStage {
  readonly status: LeadStatus;
  readonly count: number;
}

export interface LeadsStageTilesProps {
  /** The stages that hold leads, in order. */
  readonly stages: readonly LeadStage[];
  readonly selected: LeadStatus | undefined;
  readonly onSelect: (status: LeadStatus) => void;
}

const leadCount = (count: number): string => (count === 1 ? "1 lead" : `${count} leads`);

/** One stage: its count on a tile, gold when it is the one open, over its name. */
function StageTile({
  stage,
  isOn,
  onPress,
}: {
  readonly stage: LeadStage;
  readonly isOn: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${statusLabel(stage.status)}, ${leadCount(stage.count)}`}
      accessibilityState={{ selected: isOn }}
      onPress={onPress}
      className={cn("min-w-16 flex-1 gap-1.5 rounded active:opacity-80", focusRingStyles)}
      testID={`leads-stage-${stage.status}`}
    >
      <View
        className={cn(
          "h-14 items-center justify-center rounded",
          isOn ? "on-gold bg-surface" : "bg-surface-inset",
        )}
      >
        <Text variant="heading" accessibilityRole="none" className="text-2xl">
          {String(stage.count)}
        </Text>
      </View>
      <Text
        weight="bold"
        tone={isOn ? "primary" : "muted"}
        numberOfLines={1}
        className="text-center text-2xs"
      >
        {statusLabel(stage.status)}
      </Text>
    </Pressable>
  );
}

/**
 * A phone's way through the stages (Team-Leads): a tile for each that holds leads, its count in Rozha and
 * its name under it. More than fit scroll sideways.
 *
 *   <LeadsStageTiles stages={stages} selected="demo_offered" onSelect={setStage} />
 */
export function LeadsStageTiles({ stages, selected, onSelect }: LeadsStageTilesProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="-mx-4.5 grow-0"
      contentContainerClassName="min-w-full gap-1 px-4.5"
      accessibilityLabel="Stages"
      testID="leads-stages"
    >
      {stages.map((stage) => (
        <StageTile
          key={stage.status}
          stage={stage}
          isOn={stage.status === selected}
          onPress={() => onSelect(stage.status)}
        />
      ))}
    </ScrollView>
  );
}
