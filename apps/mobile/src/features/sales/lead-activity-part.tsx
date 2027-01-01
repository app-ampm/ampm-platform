import { useLeadActivities } from "@ampm/api-client";
import { clockTime, formatNearDay, type LeadActivityView, type LeadView } from "@ampm/core";
import {
  Button,
  NumberedList,
  Section,
  SectionError,
  Skeleton,
  Stack,
  type NumberedListItem,
} from "@ampm/ui";

import { activityLabel, isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";

/** Three lines in the list's place while it loads, so the page does not jump when it arrives. */
function ActivitySkeleton() {
  return (
    <Stack
      gap={3}
      testID="lead-activity-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading what has happened"
    >
      <Skeleton shape="text" className="w-40" />
      <Skeleton shape="text" className="w-56" />
      <Skeleton shape="text" className="w-32" />
    </Stack>
  );
}

/** "28 December, 18:02": when it happened, as the head of its line. */
const momentOf = (iso: string, now: Date): string =>
  `${formatNearDay(iso, now)}, ${clockTime(iso)}`;

function activityItem(activity: LeadActivityView, now: Date): NumberedListItem {
  const isAnswers = activity.activityType === "questionnaire" && !activity.summary;
  const words = isAnswers ? "The answers are kept below." : activity.summary;
  return {
    key: activity.id,
    title: momentOf(activity.occurredAt, now),
    detail: [activityLabel(activity.activityType), words].filter(Boolean).join(". "),
  };
}

/** Where the lead began: the last line, whatever has happened since. */
function beginning(lead: LeadView, now: Date): NumberedListItem {
  const from = `Came to us through ${lead.source.name}`;
  return {
    key: "began",
    title: momentOf(lead.createdAt, now),
    detail: lead.requestedDemo ? `${from}. Asked for a demo` : from,
  };
}

function Activity({ lead }: { readonly lead: LeadView }) {
  const activities = useLeadActivities(lead.id);
  const now = new Date();
  if (activities.isPending) return <ActivitySkeleton />;
  if (activities.isError) {
    return (
      <SectionError
        title="What’s happened"
        error={activities.error}
        onRetry={() => void activities.refetch()}
      />
    );
  }
  const items = activities.data.items.map((activity) => activityItem(activity, now));
  return <NumberedList items={[...items, beginning(lead, now)]} testID="lead-activity-timeline" />;
}

export interface LeadActivityPartProps {
  readonly lead: LeadView;
  /** Opens the note sheet. */
  readonly onAdd: () => void;
}

/**
 * What has happened with a lead (ALead), newest first, down to where it came from. Sales add a note of a call or a
 * message while the lead is open. The call that is planned next stands on the card beside it (`LeadNextCard`).
 *
 *   <LeadActivityPart lead={lead} onAdd={() => setLogging(true)} />
 */
export function LeadActivityPart({ lead, onAdd }: LeadActivityPartProps) {
  const canAdd = useCanUpdateLead() && isOpenLead(lead.status);
  return (
    <Section
      title="What’s happened"
      trailing={
        canAdd ? (
          <Button variant="link" size="sm" onPress={onAdd} testID="lead-activity-add">
            Add a note
          </Button>
        ) : undefined
      }
      testID="lead-activity"
    >
      <Activity lead={lead} />
    </Section>
  );
}
