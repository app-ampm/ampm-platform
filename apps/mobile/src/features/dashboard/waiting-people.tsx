import { View } from "react-native";
import type { Href } from "expo-router";

import { Avatar, ListItem, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { inboxSpoken, waitedFor, type InboxItem } from "@/features/inbox/inbox.format";
import { usePageLink } from "@/navigation/use-page-link";

import { PanelMore } from "@/components/panel-more";

/** How many it names; the inbox has the rest. */
const PEOPLE_SHOWN = 4;

function PersonWaiting({ item, now, isFirst }: { item: InboxItem; now: Date; isFirst: boolean }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={item.who}
      subtitle={item.line}
      leading={<Avatar name={item.who} tone="highlight" />}
      trailing={
        <Text weight="bold" tone={item.isLate ? "alert" : "muted"} className="text-md">
          {waitedFor(item, now)}
        </Text>
      }
      {...link(item.href)}
      accessibilityLabel={inboxSpoken(item, now)}
      className={isFirst ? "border-t-0" : ""}
      testID={`home-waiting-${item.key}`}
    />
  );
}

export interface WaitingPeopleProps {
  readonly title: string;
  /** Those who wait beside the one that comes first. */
  readonly items: readonly InboxItem[];
  /** The page with all of them: the inbox, or the one list the person has of it. */
  readonly inboxHref: Href;
  readonly now: Date;
}

/**
 * Who else waits for a reply, after the one in gold, the longest wait first; everyone who does, for a reader who can
 * answer none of them.
 *
 *   <WaitingPeople title="Also waiting for a reply" items={others} inboxHref="/inbox" now={now} />
 */
export function WaitingPeople({ title, items, inboxHref, now }: WaitingPeopleProps) {
  return (
    <Panel
      title={title}
      trailing={<PanelMore label="Inbox" href={inboxHref} testID="home-waiting-all" />}
      className="gap-1"
      testID="home-waiting"
    >
      <View>
        {items.slice(0, PEOPLE_SHOWN).map((item, index) => (
          <PersonWaiting key={item.key} item={item} now={now} isFirst={index === 0} />
        ))}
      </View>
    </Panel>
  );
}
