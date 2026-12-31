import { View } from "react-native";

import { Button, ListItem, Text } from "@ampm/ui";

import { StatusMark, type StatusMarkProps } from "@/components/status-mark";

export interface PartyMark extends Pick<StatusMarkProps, "tone"> {
  readonly key: string;
  readonly label: string;
}

/** What one press says of them: "They’re here", "They’ve left". */
export interface PartyPress {
  readonly label: string;
  /** With their name, for a screen reader: "Rao family: here". */
  readonly said: string;
  readonly onPress: () => void;
  readonly isPending: boolean;
  /** The first who is due: the one gold button of the page. */
  readonly isNext: boolean;
  readonly testID: string;
}

export interface PartyRowProps {
  /** "Rao family, 3". */
  readonly title: string;
  /** What they are on, where they sleep and which car they have. */
  readonly line: string;
  /** "14:20"; null while nobody knows it. */
  readonly time: string | null;
  /** That they are late, here or without a car. */
  readonly marks: readonly PartyMark[];
  readonly summary: string;
  readonly onOpen: () => void;
  readonly press: PartyPress | null;
  readonly testID: string;
}

/** When they come or go, and how far they are. */
function TimeAndMarks({ time, marks }: Pick<PartyRowProps, "time" | "marks">) {
  return (
    <View className="items-end gap-0.5">
      {time === null ? null : (
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {time}
        </Text>
      )}
      {marks.map(({ key, label, tone }) => (
        <StatusMark key={key} label={label} tone={tone} />
      ))}
    </View>
  );
}

function Press({ press }: { readonly press: PartyPress }) {
  return (
    <Button
      size="sm"
      variant={press.isNext ? "primary" : "secondary"}
      className="mb-3.5 self-start md:mb-0 md:self-center"
      loading={press.isPending}
      onPress={press.onPress}
      accessibilityLabel={press.said}
      testID={press.testID}
    >
      {press.label}
    </Button>
  );
}

/**
 * One household on the day it comes or goes home (ACheckIn's "Arriving now"): who they are and what they are on, when, how
 * far they are, and one press that says they are here or have left.
 *
 *   <PartyRow title="Rao family, 3" line="6E 2131 from Mumbai" time="10:40" marks={[]} … />
 */
export function PartyRow(props: PartyRowProps) {
  const { title, line, time, marks, summary, onOpen, press, testID } = props;
  return (
    <View className="border-t border-subtle md:flex-row md:items-center md:gap-3">
      <ListItem
        tone="plain"
        title={title}
        titleLines={2}
        subtitle={line}
        subtitleLines={4}
        trailing={<TimeAndMarks {...{ time, marks }} />}
        onPress={onOpen}
        showChevron={press === null}
        accessibilityLabel={summary}
        className="min-w-0 border-t-0 md:flex-1"
        testID={testID}
      />
      {press ? <Press press={press} /> : null}
    </View>
  );
}
