import { View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Screen, useLayoutAt } from "@ampm/ui";

import { BACK_TO_INBOX } from "@/navigation/from-inbox";
import { INBOX } from "@/navigation/staff-area-list";

import { EnquiriesHeader } from "./enquiries-header";
import { EnquiriesSplit } from "./enquiries-split";
import type { WayBack } from "./enquiry-frame";
import { BACK_TO_QUEUE } from "./enquiry-heading";
import { EnquiryPane } from "./enquiry-pane";
import { EnquiryQueuePanel } from "./enquiry-queue-panel";
import {
  parseQueueAssignee,
  parseQueueStage,
  queueHref,
  type QueueFilter,
  type QueueParam,
} from "./queue-filter";

export interface StaffEnquiryDetailScreenProps {
  readonly enquiryId: string;
  /** The queue's stage filter, carried in the address beside the open enquiry. */
  readonly stage?: QueueParam;
  /** The queue's owner filter, carried the same way. */
  readonly assignee?: QueueParam;
  /** Opened from the Inbox's Everything, where the arrow goes back to. */
  readonly isFromInbox?: boolean | undefined;
}

/**
 * One enquiry. On a phone it opens on the hotel's picture (Team-Enquiry), on a tablet on a card, each
 * with a round button back to the list and no tab bar. From 1024 the list stands beside it, under the
 * page's title and filters (Admin-Enquiries). The same tree at every width: only the wrappers' props
 * change, and the header and the list have slots that stay empty where a width has none, so what is
 * under way in the enquiry survives a tablet turning or the window crossing 1024. Back returns to the
 * list whether that page is under this one (a phone opened it) or not (a desk replaced it with this).
 */
export function StaffEnquiryDetailScreen({
  enquiryId,
  stage: stageParam,
  assignee: assigneeParam,
  isFromInbox = false,
}: StaffEnquiryDetailScreenProps) {
  const isSplit = useLayoutAt("lg");
  const isPhone = !useLayoutAt("md");
  const router = useRouter();
  const stage = parseQueueStage(stageParam);
  const assignee = parseQueueAssignee(assigneeParam);
  const filter: QueueFilter = { stage, assignee };
  const back: WayBack = isFromInbox
    ? { onPress: () => router.dismissTo(INBOX), label: BACK_TO_INBOX }
    : { onPress: () => router.dismissTo(queueHref(stage, assignee)), label: BACK_TO_QUEUE };
  return (
    <Screen
      width="wide"
      edges={isPhone ? "bleed" : "inset"}
      contentClassName={isPhone ? "gap-0 px-0 pt-0" : undefined}
      header={isSplit ? <EnquiriesHeader {...filter} /> : null}
    >
      <EnquiriesSplit queue={isSplit ? <EnquiryQueuePanel openId={enquiryId} {...filter} /> : null}>
        {/* Keyed: choosing another enquiry beside the list starts its page afresh (no draft carried
            over); crossing 1024 changes no key, so a draft stays. */}
        <EnquiryPane key={enquiryId} enquiryId={enquiryId} back={isSplit ? undefined : back} />
      </EnquiriesSplit>
      <PhoneFoot isPhone={isPhone} />
    </Screen>
  );
}

/** Keeps the last words above the home indicator, where the page runs under it. */
function PhoneFoot({ isPhone }: { readonly isPhone: boolean }) {
  const insets = useSafeAreaInsets();
  return <View style={{ height: isPhone ? insets.bottom : 0 }} />;
}
