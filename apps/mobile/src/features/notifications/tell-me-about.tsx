import { useNotificationPreferences } from "@ampm/api-client";
import { Button, ListItem, Section, SectionError, Skeleton } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { channelsLine, topicCopy } from "./preferences.format";

export interface TellMeAboutProps {
  /** `panel` (default) beside the notices; `page` as a part of a page of its own. */
  readonly look?: "panel" | "page" | undefined;
}

const TITLE = "Tell me about";

/**
 * What AMPM tells the person about and how it reaches them, as it is set now (AAlerts, AInbox, AAccount), with the way to
 * change it: each kind has a switch for every way on a page of its own.
 *
 *   <TellMeAbout />
 */
export function TellMeAbout({ look = "panel" }: TellMeAboutProps) {
  const link = usePageLink();
  const { data, error, refetch } = useNotificationPreferences();
  if (error) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-64 w-full rounded-md" testID="topics-loading" />;
  const topics = (
    <RowList>
      {data.topics.map(({ topic, channels }) => (
        <ListItem
          key={topic}
          tone="plain"
          title={topicCopy(topic).label}
          subtitle={channelsLine(channels)}
        />
      ))}
    </RowList>
  );
  const change = { ...link("/account/notification-preferences"), testID: "notices-preferences" };
  if (look === "page") {
    return (
      <Section
        title={TITLE}
        trailing={
          <Button variant="link" size="sm" {...change} accessibilityLabel="Choose what we send you">
            Change
          </Button>
        }
        testID="topics"
      >
        {topics}
      </Section>
    );
  }
  return (
    <Panel title={TITLE} testID="topics">
      {topics}
      <Button variant="secondary" fullWidth {...change}>
        Choose what we send you
      </Button>
    </Panel>
  );
}
