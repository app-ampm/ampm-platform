import { useLeadActivities } from "@ampm/api-client";
import { formatShortDay, type LeadActivityView, type LeadView } from "@ampm/core";
import { Button, FactList, SectionError, Skeleton, Stack, type FactListItem } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { firstName, isCallDue } from "./lead-signals";
import { activityLabel, isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";

/** Three lines in the list's place while it loads, so the card does not jump when it arrives. */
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

function activityItem(activity: LeadActivityView, now: Date): FactListItem {
  const isAnswers = activity.activityType === "questionnaire" && !activity.summary;
  return {
    key: activity.id,
    label: formatShortDay(activity.occurredAt, now),
    title: activityLabel(activity.activityType),
    detail: isAnswers ? "The answers are kept below" : (activity.summary ?? undefined),
  };
}

/** The call planned next, over what has happened: it stands until someone says how it went. */
function planned(lead: LeadView, now: Date): readonly FactListItem[] {
  if (!lead.nextFollowUpAt || !isOpenLead(lead.status)) return [];
  const isLate = isCallDue(lead, now.getTime());
  return [
    {
      key: "planned",
      label: formatShortDay(lead.nextFollowUpAt, now),
      title: `Call ${firstName(lead.name)}`,
      detail: isLate ? "Due. Add a note once you’ve spoken." : "Planned next",
    },
  ];
}

/** Where the lead began: the last line, whatever has happened since. */
function beginning(lead: LeadView, now: Date): FactListItem {
  return {
    key: "began",
    label: formatShortDay(lead.createdAt, now),
    title: `Came to us through ${lead.source.name}`,
    detail: lead.requestedDemo ? "Asked for a demo" : undefined,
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
  return (
    <FactList
      items={[...planned(lead, now), ...items, beginning(lead, now)]}
      testID="lead-activity-timeline"
    />
  );
}

export interface LeadActivityCardProps {
  readonly lead: LeadView;
  /** Opens the note sheet. */
  readonly onAdd: () => void;
}

/**
 * What has happened with a lead (Admin-Lead), newest first, down to where it came from, under the call
 * planned next. Sales add a note
 * of a call or a message while the lead is open.
 *
 *   <LeadActivityCard lead={lead} onAdd={() => setLogging(true)} />
 */
export function LeadActivityCard({ lead, onAdd }: LeadActivityCardProps) {
  const canAdd = useCanUpdateLead() && isOpenLead(lead.status);
  return (
    <Panel
      title="What’s happened"
      trailing={
        canAdd ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={onAdd}
            testID="lead-activity-add"
          >
            Add a note
          </Button>
        ) : undefined
      }
      testID="lead-activity"
    >
      <Activity lead={lead} />
    </Panel>
  );
}
