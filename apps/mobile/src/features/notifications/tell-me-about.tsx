import { useNotificationPreferences } from "@ampm/api-client";
import { Button, ListItem, SectionError, Skeleton } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { channelsLine, topicCopy } from "./preferences.format";

/**
 * What AMPM tells the person about and how it reaches them, as it is set now (AAlerts, AInbox, AAccount), with the way to
 * change it: each kind has a switch for every way on a page of its own.
 *
 *   <TellMeAbout />
 */
export function TellMeAbout() {
  const link = usePageLink();
  const { data, error, refetch } = useNotificationPreferences();
  if (error)
    return <SectionError title="Tell me about" error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-64 w-full rounded-md" testID="topics-loading" />;
  return (
    <Panel title="Tell me about" testID="topics">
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
      <Button
        variant="secondary"
        fullWidth
        {...link("/account/notification-preferences")}
        testID="notices-preferences"
      >
        Choose what we send you
      </Button>
    </Panel>
  );
}
