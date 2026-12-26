import { useCallback, type ReactNode } from "react";
import { useFocusEffect, useRouter } from "expo-router";

import { useStaffEnquiries } from "@ampm/api-client";
import { EmptyState, Screen, useLayoutAt } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { EnquiriesHeader } from "./enquiries-header";
import { EnquiriesSplit } from "./enquiries-split";
import { EnquiryPaneLoading } from "./enquiry-pane-loading";
import { EnquiryQueueList } from "./enquiry-queue-list";
import { EnquiryQueuePanel } from "./enquiry-queue-panel";
import {
  enquiryHref,
  parseQueueAssignee,
  parseQueueStage,
  queueQuery,
  type QueueFilter,
  type QueueParam,
} from "./queue-filter";

export interface StaffEnquiriesListScreenProps {
  readonly tabBar?: ReactNode;
  /** The `stage` search param: the list shows only that pipeline stage. */
  readonly stage?: QueueParam;
  /** The `assignee` search param: only the reader's open enquiries, or the open ones nobody holds. */
  readonly assignee?: QueueParam;
}

/**
 * Every client's hotel enquiries, longest wait first (Admin-Enquiries). On a phone and a tablet, cards under
 * the title and the filters; tap one to open its page. From 1024 the list stands beside an open enquiry,
 * and the open enquiry is a route: once the list has loaded, this page is replaced by the first
 * enquiry's, whose one tree keeps what is under way across 1024.
 *
 *   <StaffEnquiriesListScreen tabBar={<AppTabBar />} stage={stage} assignee={assignee} />
 */
export function StaffEnquiriesListScreen({
  tabBar,
  stage: stageParam,
  assignee: assigneeParam,
}: StaffEnquiriesListScreenProps) {
  const link = usePageLink();
  const isSplit = useLayoutAt("lg");
  const stage = parseQueueStage(stageParam);
  const assignee = parseQueueAssignee(assigneeParam);
  const filter: QueueFilter = { stage, assignee };
  const enquiries = useStaffEnquiries(queueQuery(stage, assignee));
  useOpenFirstBesideQueue(isSplit, enquiries.data?.items[0]?.id, filter);
  return (
    <Screen width="wide" tabBar={tabBar} header={<EnquiriesHeader {...filter} />}>
      <EnquiriesSplit
        queue={
          isSplit ? (
            <EnquiryQueuePanel openId={undefined} {...filter} />
          ) : (
            <EnquiryQueueList
              enquiries={enquiries}
              linkTo={(id) => link(`/enquiries/${id}`)}
              {...filter}
            />
          )
        }
      >
        {isSplit ? <NothingOpen enquiries={enquiries} /> : null}
      </EnquiriesSplit>
    </Screen>
  );
}

/**
 * From 1024, opens the first enquiry in the list at its own address, in place of this page (no history
 * entry): the address names what is open, a refresh reopens it, and the list beside it changes the
 * selection in place. Only while this page is focused, so a list left under a pushed enquiry never
 * redirects the screen above it when the window widens.
 */
function useOpenFirstBesideQueue(
  isSplit: boolean,
  firstId: string | undefined,
  { stage, assignee }: QueueFilter,
): void {
  const router = useRouter();
  useFocusEffect(
    useCallback(() => {
      if (isSplit && firstId) router.replace(enquiryHref(firstId, stage, assignee));
    }, [isSplit, firstId, stage, assignee, router]),
  );
}

/**
 * Beside the list while nothing is open: the enquiry's shapes while the list loads (or the first
 * enquiry's page is on its way), and a plain word when there is nothing to open.
 */
function NothingOpen({ enquiries }: { readonly enquiries: ReturnType<typeof useStaffEnquiries> }) {
  const isEmpty = enquiries.isSuccess && enquiries.data.items.length === 0;
  if (!enquiries.isError && !isEmpty) return <EnquiryPaneLoading />;
  return (
    <EmptyState
      icon="inbox"
      title="No enquiry open"
      description={
        isEmpty
          ? "One opens here once a client asks AMPM to check a hotel."
          : "Nothing can open here until the list loads."
      }
      testID="enquiry-none-open"
    />
  );
}
