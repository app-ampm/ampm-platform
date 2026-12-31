import { useState, type ReactNode } from "react";

import {
  useMarkAllNotificationsRead,
  useMe,
  useOwnNotifications,
  useOwnUnreadCount,
} from "@ampm/api-client";
import type { NotificationView } from "@ampm/core";
import {
  Button,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Section,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { RowList } from "@/components/row-list";
import { audienceOf } from "@/navigation/routes";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { NoticeRow } from "./notice-row";
import { EVERYTHING, NoneLikeIt, NoticesPick, shownQuery, type NoticesShown } from "./notices-pick";
import { groupNotices, howManyNew } from "./notices.format";
import { PushOfferCard } from "./push/push-offer-card";
import { TellMeAbout } from "./tell-me-about";

type Inbox = ReturnType<typeof useOwnNotifications>;

/** While something is unread, wherever it stands in the list; it refreshes the list and the badge. */
function MarkAllRead() {
  const markAll = useMarkAllNotificationsRead();
  return (
    <Button
      variant="secondary"
      loading={markAll.isPending}
      onPress={() => markAll.mutate()}
      testID="notices-mark-all"
    >
      Mark all as read
    </Button>
  );
}

interface NoticeGroupProps {
  readonly title: string;
  readonly notices: readonly NotificationView[];
}

/** One group under its title. */
function NoticeGroup({ title, notices }: NoticeGroupProps) {
  if (notices.length === 0) return null;
  return (
    <Section title={title}>
      <RowList>
        {notices.map((notice) => (
          <NoticeRow key={notice.id} notice={notice} />
        ))}
      </RowList>
    </Section>
  );
}

interface ShownProps {
  readonly inbox: Inbox;
  readonly shown: NoticesShown;
}

/** What came today, then the rest, then Load more. */
function Notices({ inbox }: Pick<ShownProps, "inbox">) {
  const { today, earlier } = groupNotices(inbox.items, new Date());
  return (
    <>
      <NoticeGroup title="Today" notices={today} />
      <NoticeGroup title="Earlier" notices={earlier} />
      <LoadMore
        hasMore={inbox.hasMore}
        loading={inbox.isLoadingMore}
        failed={inbox.loadMoreError}
        onLoadMore={inbox.loadMore}
        testID="notices-load-more"
      />
    </>
  );
}

/** Whether the reader is one of the team, whose page is as close as the team's others. */
function useIsStaff(): boolean {
  const me = useMe().data;
  return me ? audienceOf(me.principal.type) === "staff" : false;
}

/** The empty inbox, in the reader's own terms. */
function NoNotices() {
  const isStaff = useIsStaff();
  return (
    <EmptyState
      title="Nothing new yet"
      description={
        isStaff
          ? "New enquiries, clients’ decisions and follow-ups for you arrive here."
          : "AMPM tells you here when an enquiry moves on or your plan changes."
      }
      testID="notices-empty"
    />
  );
}

/** Loading, error and empty, then the notices. */
function NoticesBody({ inbox, shown }: ShownProps) {
  const goToSignIn = useGoToSignIn();
  if (inbox.isPending) {
    return (
      <Stack gap={3} testID="notices-loading">
        <Skeleton className="h-17 w-full" />
        <Skeleton className="h-17 w-full" />
        <Skeleton className="h-17 w-full" />
      </Stack>
    );
  }
  if (inbox.isError) {
    return (
      <QueryErrorState
        error={inbox.error}
        onRetry={inbox.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your notifications" }}
      />
    );
  }
  if (inbox.items.length === 0) {
    return shown === EVERYTHING ? <NoNotices /> : <NoneLikeIt shown={shown} />;
  }
  return <Notices inbox={inbox} />;
}

interface HeadProps {
  readonly isStaff: boolean;
  readonly pick: ReactNode;
  /** The count and "Mark all as read" are about every notice, so one kind alone has neither. */
  readonly isOneKind: boolean;
}

/** The title with how many are new, which to show, and the way to have seen them all. */
function Head({ isStaff, pick, isOneKind }: HeadProps) {
  const { isWide } = useWindowClass();
  const back = useBackTo("/account");
  const isListed = useIsListed(false);
  const unread = useOwnUnreadCount().data?.unread;
  const canClear = !isOneKind && unread !== undefined && unread > 0;
  return (
    <ScreenHeader
      size={isStaff ? "title" : "display"}
      title="Notifications"
      subtitle={unread === undefined ? undefined : howManyNew(unread)}
      onBack={isWide && isListed ? undefined : back}
      backLabel={isWide ? "Your account" : undefined}
      actions={
        pick || canClear ? (
          <>
            {pick}
            {canClear ? <MarkAllRead /> : null}
          </>
        ) : undefined
      }
    />
  );
}

/**
 * CP-39's notifications (AAlerts, and AInbox for the team; W2 slice 2b, D-210, D-250): what came today, then what came
 * earlier, newest first with a gold dot on what is not seen, or one kind of it alone. Opening one marks it read and goes
 * to what it is about. Beside them how each topic reaches the person (D-212). At `/account/notifications`, under More,
 * which carries the unread count.
 */
export function NotificationsScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isStaff = useIsStaff();
  const [shown, setShown] = useState<NoticesShown>(EVERYTHING);
  const inbox = useOwnNotifications(shownQuery(shown));
  const hasPick = shown !== EVERYTHING || inbox.items.length > 0;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <Head
          isStaff={isStaff}
          isOneKind={shownQuery(shown).topic !== undefined}
          pick={hasPick ? <NoticesPick shown={shown} onPick={setShown} /> : null}
        />
      }
    >
      <PageColumns
        look={isStaff ? "close" : "wide"}
        main={<NoticesBody inbox={inbox} shown={shown} />}
        side={
          <>
            <PushOfferCard />
            <TellMeAbout />
          </>
        }
      />
    </Screen>
  );
}
