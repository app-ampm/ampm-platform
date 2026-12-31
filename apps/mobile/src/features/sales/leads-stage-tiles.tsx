import { Pressable, View } from "react-native";

import type { LeadStatus } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  groundScope,
  pressableRowStyles,
  ScrollRow,
  Text,
  useGround,
} from "@ampm/ui";

import { statusLabel } from "./sales.format";

export interface LeadStage {
  readonly status: LeadStatus;
  readonly count: number;
}

export interface LeadsStageTilesProps {
  /** The stages that hold leads, in order. */
  readonly stages: readonly LeadStage[];
  /** Whether more leads wait unloaded, so that a stage may hold more: its count then has a "+". */
  readonly isPartial?: boolean | undefined;
  readonly selected: LeadStatus | undefined;
  readonly onSelect: (status: LeadStatus) => void;
}

const leadCount = (count: number): string => (count === 1 ? "1 lead" : `${count} leads`);

/** One stage: its count on a tile, gold when it is the one open, over its name. */
function StageTile({
  stage,
  isPartial,
  isOn,
  onPress,
}: {
  readonly stage: LeadStage;
  readonly isPartial: boolean;
  readonly isOn: boolean;
  readonly onPress: () => void;
}) {
  const scope = groundScope[useGround()];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${statusLabel(stage.status)}, ${isPartial ? "at least " : ""}${leadCount(stage.count)}`}
      accessibilityState={{ selected: isOn }}
      onPress={onPress}
      className={cn("min-w-16 flex-1 gap-1.5 rounded", pressableRowStyles, focusRingStyles)}
      testID={`leads-stage-${stage.status}`}
    >
      <View
        className={cn(
          "h-14 items-center justify-center rounded",
          // The page's own ground. Named here too, or NativeWind makes the tile again once it is on.
          isOn ? "on-gold bg-surface" : cn(scope, "bg-surface-inset"),
        )}
      >
        <Text variant="heading" accessibilityRole="none" className="text-2xl">
          {isPartial ? `${stage.count}+` : String(stage.count)}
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
 * A phone's way through the stages (Team-Leads): a tile for each that holds leads, its count in Cormorant Garamond and
 * its name under it. More than fit scroll sideways, with an arrow where some are hidden.
 *
 *   <LeadsStageTiles stages={stages} selected="demo_offered" onSelect={setStage} />
 */
export function LeadsStageTiles({
  stages,
  isPartial = false,
  selected,
  onSelect,
}: LeadsStageTilesProps) {
  return (
    <ScrollRow
      bleeds
      contentClassName="min-w-full gap-1"
      accessibilityLabel="Stages"
      testID="leads-stages"
    >
      {stages.map((stage) => (
        <StageTile
          key={stage.status}
          stage={stage}
          isPartial={isPartial}
          isOn={stage.status === selected}
          onPress={() => onSelect(stage.status)}
        />
      ))}
    </ScrollRow>
  );
}
