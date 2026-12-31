import type { Href } from "expo-router";

import { Avatar, ListItem, Section, Text } from "@ampm/ui";

import { PanelMore } from "@/components/panel-more";
import { RowList } from "@/components/row-list";
import { inboxSpoken, waitedFor, type InboxItem } from "@/features/inbox/inbox.format";
import { usePageLink } from "@/navigation/use-page-link";

/** How many it names; the inbox has the rest. */
const PEOPLE_SHOWN = 4;

function PersonWaiting({ item, now }: { item: InboxItem; now: Date }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={item.who}
      subtitle={item.line}
      leading={<Avatar name={item.who} tone="line" />}
      trailing={
        <Text
          weight={item.isLate ? "semibold" : undefined}
          tone={item.isLate ? "alert" : "muted"}
          className="text-md"
        >
          {waitedFor(item, now)}
        </Text>
      }
      {...link(item.href)}
      accessibilityLabel={inboxSpoken(item, now)}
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
 * Who else waits for a reply, after the one on ivory, the longest wait first; everyone who does, for a reader who can
 * answer none of them.
 *
 *   <WaitingPeople title="Also waiting for a reply" items={others} inboxHref="/inbox" now={now} />
 */
export function WaitingPeople({ title, items, inboxHref, now }: WaitingPeopleProps) {
  return (
    <Section
      title={title}
      trailing={<PanelMore label="Inbox" href={inboxHref} testID="home-waiting-all" />}
      // The board has it at 30 beside the page's larger part.
      titleClassName="lg:text-3xl"
      testID="home-waiting"
    >
      <RowList>
        {items.slice(0, PEOPLE_SHOWN).map((item) => (
          <PersonWaiting key={item.key} item={item} now={now} />
        ))}
      </RowList>
    </Section>
  );
}
