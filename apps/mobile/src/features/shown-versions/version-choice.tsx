import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import type { ShownVersion } from "@ampm/core";
import {
  cn,
  focusRingStyles,
  Grid,
  SegmentedControl,
  Text,
  useArrowKeys,
  useGround,
} from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { useWindowClass } from "@/navigation/use-window-class";

import { versionLabel, versionLine } from "./shown-version.format";

type AnyShown = Pick<ShownVersion, "id" | "status" | "versionNumber" | "shared" | "answer">;

export interface VersionChoiceProps<V extends AnyShown> {
  /** The newest first. */
  readonly versions: readonly V[];
  /** The one on the page. */
  readonly version: V;
  readonly onChoose: (versionId: string) => void;
  /** A version's first picture, at the size and corners it is given. */
  readonly coverOf: (version: V, className: string) => ReactNode;
}

interface VersionCardProps {
  readonly version: AnyShown;
  readonly cover: ReactNode;
  readonly isNewest: boolean;
  readonly isOn: boolean;
  readonly onPress: () => void;
}

/** One version with its first picture and what happened with it; paper for the one on the page, ringed on day. */
function VersionCard({ version, cover, isNewest, isOn, onPress }: VersionCardProps) {
  const line = versionLine(version, useReaderId(), new Date());
  const isRinged = useGround() === "day" && isOn;
  return (
    <Pressable
      role="radio"
      aria-checked={isOn}
      accessibilityLabel={`${versionLabel(version, isNewest)}, ${line}`}
      onPress={onPress}
      className={cn(
        "scope-ready grow flex-row items-center gap-3.5 rounded-xl p-2.5",
        isOn ? "border border-brand bg-surface-inset" : "bg-surface-elevated",
        isRinged ? "border-2 border-accent" : "",
        focusRingStyles,
      )}
      testID={`version-${version.id}`}
    >
      {cover}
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
 *   <VersionChoice {...{ versions, version }} onChoose={setChosen} coverOf={(each, size) => <Cover … />} />
 */
export function VersionChoice<V extends AnyShown>(props: VersionChoiceProps<V>) {
  const { versions, version, onChoose, coverOf } = props;
  const { isWide } = useWindowClass();
  const arrowKeys = useArrowKeys("radio");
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
        testID="versions"
      />
    );
  return (
    <View role="radiogroup" aria-label="Versions" testID="versions" {...arrowKeys}>
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5}>
        {versions.map((each, index) => (
          <VersionCard
            key={each.id}
            version={each}
            cover={coverOf(each, "h-20 w-28 shrink-0 rounded-lg")}
            isNewest={index === 0}
            isOn={each.id === version.id}
            onPress={() => onChoose(each.id)}
          />
        ))}
      </Grid>
    </View>
  );
}
