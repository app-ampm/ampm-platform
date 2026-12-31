import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, pagePress, Text, type PageLink } from "@ampm/ui";

import { Panel } from "@/components/panel";

/** One version of something AMPM shared, as its timeline tells it. */
export interface TimelineVersion {
  readonly id: string;
  readonly versionNumber: number;
  /** What happened with it: "Shared 6 Nov", "Kabir asked for changes on 2 Nov". */
  readonly line: string;
  /** How it stands, in a word or two: "Replaced", "Waiting for Kabir". */
  readonly standing: string;
  /** It waits for an answer, said in gold. */
  readonly isWaiting: boolean;
  readonly link: PageLink;
}

export interface VersionTimelineProps {
  /** Newest first. */
  readonly versions: readonly TimelineVersion[];
  /** The one the page is about, marked and not pressed. */
  readonly shownId: string;
  readonly testID: string;
}

interface VersionRowProps {
  readonly version: TimelineVersion;
  readonly isNewest: boolean;
  readonly isShown: boolean;
}

const nameOf = ({ version, isNewest }: VersionRowProps): string =>
  `Version ${version.versionNumber}${isNewest ? ", now" : ""}`;

const ROW = "min-h-16 flex-row items-center gap-4 border-t border-subtle py-3";

/** What a row holds: what happened with the version, and how it stands. */
function VersionWords(props: VersionRowProps) {
  const { version } = props;
  return (
    <>
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {nameOf(props)}
        </Text>
        <Text className="text-sm">{version.line}</Text>
      </View>
      <Text tone={version.isWaiting ? "accent" : "muted"} className="text-sm">
        {version.standing}
      </Text>
    </>
  );
}

function VersionRow(props: VersionRowProps) {
  const { version, isShown } = props;
  const spoken = [nameOf(props), version.line, version.standing].join(", ");
  const testID = `version-${version.id}`;
  if (isShown) {
    return (
      <View
        accessible
        accessibilityLabel={`${spoken}, you’re looking at this one`}
        className={ROW}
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
      className={cn(ROW, focusRingStyles)}
      testID={testID}
    >
      <VersionWords {...props} />
      <Icon name="arrow-right" size="sm" tone="accent" />
    </Pressable>
  );
}

/**
 * Every version of something AMPM shared, newest first: what happened with each, and the way
 * to look back at it. Nothing while there is only one.
 *
 *   <VersionTimeline versions={versions} shownId={proposal.id} testID="proposal-versions" />
 */
export function VersionTimeline({ versions, shownId, testID }: VersionTimelineProps) {
  if (versions.length < 2) return null;
  return (
    <Panel title="Versions" testID={testID}>
      <View>
        {versions.map((version, index) => (
          <VersionRow
            key={version.id}
            version={version}
            isNewest={index === 0}
            isShown={version.id === shownId}
          />
        ))}
      </View>
    </Panel>
  );
}
