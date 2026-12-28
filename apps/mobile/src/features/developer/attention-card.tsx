import { View } from "react-native";

import { useLookForUpdates } from "@ampm/api-client";
import { Button, Icon, Row, StatusChip, Text, type StatusChipProps } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { attentionItems } from "./attention";
import type { AttentionItem } from "./attention-item";
import { isAllKnown, type Known } from "./knowledge";
import { whenIn } from "./updates.words";

export interface AttentionCardProps {
  readonly known: Known;
  readonly now: Date;
  /** Opens where a line is settled. */
  readonly onGo: (to: AttentionItem["to"]) => void;
}

interface LineProps extends Pick<AttentionCardProps, "onGo"> {
  readonly item: AttentionItem;
}

function Line({ item, onGo }: LineProps) {
  const { key, icon, title, detail, to } = item;
  return (
    <View
      role="listitem"
      className="gap-3 border-t border-subtle py-3 md:flex-row md:items-center"
      testID={`developer-attention-${key}`}
    >
      <View className="min-w-0 flex-row gap-3 md:flex-1">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-inset">
          <Icon name={icon} size="md" />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text weight="bold">{title}</Text>
          <Text tone="muted" className="text-md">
            {detail}
          </Text>
        </View>
      </View>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => onGo(to)}
        accessibilityLabel={`${to === "keys" ? "Open Keys" : "See details"}: ${title}`}
        className="self-start md:self-center"
        testID={`developer-go-${key}`}
      >
        {to === "keys" ? "Open Keys" : "See details"}
      </Button>
    </View>
  );
}

/** When the server last looked, and the way to have it look now. */
function LookAgain({ known: { board }, now, isRestInOrder }: LookAgainProps) {
  const look = useLookForUpdates();
  const { reportedAt, isHelperHere } = board;
  const checked = reportedAt
    ? `Checked ${whenIn(reportedAt, now)}.${isHelperHere ? " The server looks by itself every minute." : ""}`
    : "The server hasn’t looked yet.";
  return (
    <Row gap={3} justify="between" align="center" wrap className="border-t border-subtle pt-3">
      <Text tone="muted" className="min-w-36 flex-1 text-md" testID="developer-looked">
        {isRestInOrder ? `Everything else is in order. ${checked}` : checked}
      </Text>
      <Button
        variant="secondary"
        size="sm"
        icon="refresh"
        disabled={!isHelperHere}
        loading={look.isPending}
        onPress={() => look.mutate()}
        testID="developer-look"
      >
        Check now
      </Button>
    </Row>
  );
}

interface LookAgainProps extends Pick<AttentionCardProps, "known" | "now"> {
  /** Something is listed, and all that isn't is known to be well. */
  readonly isRestInOrder: boolean;
}

interface Heading {
  readonly title: string;
  readonly about: string;
  readonly chip: StatusChipProps;
}

/** All is called well only where everything has answered. */
function headingOf(items: readonly AttentionItem[], isKnown: boolean): Heading {
  const toDo = items.filter(({ isPassing }) => !isPassing).length;
  if (toDo > 0) {
    return {
      title: "What needs your attention",
      about: "The most urgent first.",
      chip: { label: `${toDo} to do`, tone: "danger" },
    };
  }
  if (!isKnown) {
    return {
      title: "Not everything is known yet",
      about: "Something hasn’t answered, so this page can’t say that all is in order.",
      chip: { label: "Not known yet", tone: "neutral", icon: null },
    };
  }
  if (items.length > 0) {
    return {
      title: "Nothing needs you now",
      about: "This is going on. You don’t have to do anything about it.",
      chip: { label: "Nothing to do", tone: "neutral", icon: null },
    };
  }
  return {
    title: "Nothing needs you",
    about: "The newest version is live, and everything AMPM works with answers.",
    chip: { label: "All in order", tone: "success" },
  };
}

/** What wants doing or is going on, the most urgent first. */
export function AttentionCard({ known, now, onGo }: AttentionCardProps) {
  const items = attentionItems(known, now);
  const isKnown = isAllKnown(known, now);
  const { title, about, chip } = headingOf(items, isKnown);
  return (
    <Panel title={title} trailing={<StatusChip {...chip} />} testID="developer-attention">
      <Text tone="muted">{about}</Text>
      <View accessibilityRole="list">
        {items.map((item) => (
          <Line key={item.key} item={item} onGo={onGo} />
        ))}
      </View>
      <LookAgain known={known} now={now} isRestInOrder={isKnown && items.length > 0} />
    </Panel>
  );
}
