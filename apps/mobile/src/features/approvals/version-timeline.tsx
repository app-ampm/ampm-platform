import { Pressable, View } from "react-native";

import {
  cn,
  focusRingStyles,
  Icon,
  pagePress,
  StatusChip,
  Text,
  type PageLink,
  type StatusChipProps,
} from "@ampm/ui";

import { Panel } from "@/components/panel";

/** One version of something AMPM shared, as its timeline tells it. */
export interface TimelineVersion {
  readonly id: string;
  readonly versionNumber: number;
  /** What happened with it: "Shared 6 Nov", "Kabir asked for changes on 2 Nov". */
  readonly line: string;
  readonly chip: Pick<StatusChipProps, "label" | "tone" | "icon">;
  readonly link: PageLink;
}

export interface VersionTimelineProps {
  /** Newest first. */
  readonly versions: readonly TimelineVersion[];
  /** The one the page is about, marked and not pressed. */
  readonly shownId: string;
  readonly testID: string;
}

/** The thread the versions hang on: a bead each, a filled one for the version the page is about. */
function Bead({ isShown, isLast }: { readonly isShown: boolean; readonly isLast: boolean }) {
  return (
    <View className="w-3 items-center self-stretch pt-1.5">
      <View
        className={cn(
          "h-3 w-3 rounded-full border-2",
          isShown ? "border-highlight bg-highlight" : "border-strong",
        )}
      />
      {isLast ? null : <View className="w-0.5 grow bg-track" />}
    </View>
  );
}

interface VersionRowProps {
  readonly version: TimelineVersion;
  readonly isNewest: boolean;
  readonly isShown: boolean;
  readonly isLast: boolean;
}

const nameOf = ({ version, isNewest }: VersionRowProps): string =>
  `Version ${version.versionNumber}${isNewest ? ", now" : ""}`;

/** What a row holds: its bead on the thread, what happened with it, and its chip. */
function VersionWords(props: VersionRowProps) {
  const { version, isShown, isLast } = props;
  return (
    <>
      <Bead isShown={isShown} isLast={isLast} />
      <View
        className={cn("min-w-0 flex-1 flex-row flex-wrap items-start gap-2", !isLast && "pb-5")}
      >
        <View className="min-w-36 flex-1">
          <Text weight="bold">{nameOf(props)}</Text>
          <Text tone="muted" className="text-md">
            {version.line}
          </Text>
        </View>
        <StatusChip {...version.chip} size="sm" />
      </View>
    </>
  );
}

function VersionRow(props: VersionRowProps) {
  const { version, isShown } = props;
  const spoken = [nameOf(props), version.line, version.chip.label].join(", ");
  const testID = `version-${version.id}`;
  if (isShown) {
    return (
      <View
        accessible
        accessibilityLabel={`${spoken}, you’re looking at this one`}
        className="min-h-touch flex-row gap-3.5"
        testID={testID}
      >
        <VersionWords {...props} />
      </View>
    );
  }
  return (
    <Pressable
      {...pagePress(version.link)}
      accessibilityLabel={spoken}
      className={cn("min-h-touch flex-row gap-3.5 rounded-lg", focusRingStyles)}
      testID={testID}
    >
      <VersionWords {...props} />
      <Icon name="chevron-right" size="sm" tone="muted" className="mt-1" />
    </Pressable>
  );
}

/**
 * Every version of something AMPM shared, newest first on one thread: what happened with each, and the way
 * to look back at it. Nothing while there is only one.
 *
 *   <VersionTimeline versions={versions} shownId={proposal.id} testID="proposal-versions" />
 */
export function VersionTimeline({ versions, shownId, testID }: VersionTimelineProps) {
  if (versions.length < 2) return null;
  return (
    <Panel title="Versions" tone="night" testID={testID}>
      <View>
        {versions.map((version, index) => (
          <VersionRow
            key={version.id}
            version={version}
            isNewest={index === 0}
            isShown={version.id === shownId}
            isLast={index === versions.length - 1}
          />
        ))}
      </View>
    </Panel>
  );
}
