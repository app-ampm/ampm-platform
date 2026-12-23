import { Pressable, View } from "react-native";

import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";
import { cn, focusRingStyles, Grid, SegmentedControl, Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { DesignCover } from "@/features/designs/design-cover";
import { useWindowClass } from "@/navigation/use-window-class";

import { versionLabel, versionLine } from "./family-designs.format";

export interface VersionChoiceProps {
  readonly design: ClientDesignDetail;
  readonly version: ClientDesignVersion;
  readonly onChoose: (versionId: string) => void;
}

interface VersionCardProps {
  readonly design: ClientDesignDetail;
  readonly version: ClientDesignVersion;
  readonly isNewest: boolean;
  readonly isOn: boolean;
  readonly onPress: () => void;
}

/** One version with its first picture and what happened with it; paper for the one on the page. */
function VersionCard({ design, version, isNewest, isOn, onPress }: VersionCardProps) {
  const line = versionLine(version, useReaderId(), new Date());
  return (
    <Pressable
      role="radio"
      aria-checked={isOn}
      accessibilityLabel={`${versionLabel(version, isNewest)}, ${line}`}
      onPress={onPress}
      className={cn(
        "scope-ready grow flex-row items-center gap-3.5 rounded-xl p-2.5",
        isOn ? "on-paper bg-surface" : "bg-surface-elevated",
        focusRingStyles,
      )}
      testID={`design-version-${version.id}`}
    >
      <DesignCover
        design={design}
        url={version.pictures[0]?.thumbnailUrl}
        className="h-20 w-28 shrink-0 rounded-lg"
      />
      <View className="min-w-0 flex-1">
        <Text weight="bold">{versionLabel(version, isNewest)}</Text>
        <Text tone="muted" className="text-md">
          {line}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * The versions they were shown, the newest first, to look back at (App-Approve's track on a phone, Portal-Approve's
 * cards at a desk); nothing while there is one.
 *
 *   <VersionChoice design={design} version={version} onChoose={setChosen} />
 */
export function VersionChoice({ design, version, onChoose }: VersionChoiceProps) {
  const { isWide } = useWindowClass();
  const { versions } = design;
  if (versions.length < 2) return null;
  if (!isWide)
    return (
      <SegmentedControl
        accessibilityLabel="Versions"
        fullWidth={versions.length === 2}
        scrollable={versions.length > 2}
        options={versions.map((each, index) => ({
          value: each.id,
          label: versionLabel(each, index === 0),
        }))}
        value={version.id}
        onChange={onChoose}
        testID="design-versions"
      />
    );
  return (
    <View role="radiogroup" aria-label="Versions" testID="design-versions">
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5}>
        {versions.map((each, index) => (
          <VersionCard
            key={each.id}
            design={design}
            version={each}
            isNewest={index === 0}
            isOn={each.id === version.id}
            onPress={() => onChoose(each.id)}
          />
        ))}
      </Grid>
    </View>
  );
}
