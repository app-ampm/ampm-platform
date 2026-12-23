import type { DesignDetail, DesignVersion } from "@ampm/core";
import { Row, SegmentedControl, Stack, StatusChip, Text } from "@ampm/ui";

import { whatItIs } from "@/features/designs/design-look";

import { designChip, fixedNote, versionChip, versionStanding } from "./designs.format";

export interface VersionTabsProps {
  readonly design: DesignDetail;
  readonly version: DesignVersion;
  readonly onChoose: (versionId: string) => void;
}

/** One tab for each version, the newest first; its number alone while there is one. */
function VersionTabs({ design, version, onChoose }: VersionTabsProps) {
  if (design.versions.length === 1) {
    return <Text weight="bold">{`Version ${version.versionNumber}`}</Text>;
  }
  return (
    <SegmentedControl
      scrollable
      accessibilityLabel="Versions"
      options={design.versions.map(({ id, versionNumber }) => ({
        value: id,
        label: `Version ${versionNumber}`,
      }))}
      value={version.id}
      onChange={onChoose}
      testID="design-versions"
    />
  );
}

export interface DesignTitleProps {
  readonly design: DesignDetail;
  readonly version: DesignVersion | null;
}

/** What the design is called and is, and where the version that is looked at stands. */
export function DesignTitle({ design, version }: DesignTitleProps) {
  const now = new Date();
  const isPutAway = design.status === "archived";
  const chip =
    version && !isPutAway
      ? versionChip(version, now)
      : designChip({ status: design.status, current: null }, now);
  return (
    <Stack gap={1.5}>
      <Row gap={3} align="start" justify="between" wrap>
        <Text variant="title" accessibilityRole="header" className="min-w-36 flex-1">
          {design.title}
        </Text>
        <StatusChip {...chip} testID="design-status" />
      </Row>
      <Text tone="muted">{whatItIs(design)}</Text>
    </Stack>
  );
}

/**
 * One version in words (Admin-Designs): which it is among them, where it stands with the family, what it shows, and
 * what they said of it in their own words.
 *
 *   <VersionWords design={design} version={version} onChoose={setChosen} />
 */
export function VersionWords({ design, version, onChoose }: VersionTabsProps) {
  const { summary, answer, status } = version;
  const fixed = fixedNote(version);
  return (
    <>
      <VersionTabs design={design} version={version} onChoose={onChoose} />
      <Text tone="muted" testID="design-standing">
        {versionStanding(version, new Date())}
      </Text>
      {answer?.comment ? <Text className="text-lg">{`“${answer.comment}”`}</Text> : null}
      {summary ? <Text testID="design-words-shown">{summary}</Text> : null}
      {!summary && status === "draft" ? (
        <Text tone="muted">Nothing written beside it yet.</Text>
      ) : null}
      {fixed ? <Text tone="muted">{fixed}</Text> : null}
    </>
  );
}
