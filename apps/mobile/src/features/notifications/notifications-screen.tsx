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
  Card,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { audienceOf } from "@/navigation/routes";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { NoticeRow } from "./notice-row";
import { EVERYTHING, NoneLikeIt, NoticesPick, shownQuery, type NoticesShown } from "./notices-pick";
import { groupNotices, unseenTitle } from "./notices.format";
import { PushOfferCard } from "./push/push-offer-card";

type Inbox = ReturnType<typeof useOwnNotifications>;

/** "Mark all read", while something is unread; it refreshes the list and the badge. */
function MarkAllRead() {
  const markAll = useMarkAllNotificationsRead();
  return (
    <Button
      variant="link"
      size="sm"
      loading={markAll.isPending}
      onPress={() => markAll.mutate()}
      testID="notices-mark-all"
    >
      Mark all read
    </Button>
  );
}

interface NoticeGroupProps {
  readonly title: string;
  readonly notices: readonly NotificationView[];
  readonly isCard: boolean;
  readonly action?: ReactNode;
}

/** One group under its line: cards on a phone, ruled rows at a desk. */
function NoticeGroup({ title, notices, isCard, action }: NoticeGroupProps) {
  if (notices.length === 0) return null;
  return (
    <Stack gap={isCard ? 3 : 1}>
      <Row
        gap={3}
        align="center"
        justify="between"
        wrap
        className={action ? "min-h-touch" : undefined}
      >
        <Text
          variant="bodySmall"
          weight="bold"
          tone="muted"
          accessibilityRole="header"
          aria-level={2}
        >
          {title}
        </Text>
        {action}
      </Row>
      {notices.map((notice, index) => (
        <NoticeRow key={notice.id} notice={notice} isCard={isCard} isFirst={index === 0} />
      ))}
    </Stack>
  );
}

interface ShownProps {
  readonly inbox: Inbox;
  readonly shown: NoticesShown;
}

/**
 * What they have not seen, then the rest, then Load more; on one paper card at a desk. The count and "Mark all read" are
 * about every notice, so one kind alone has neither.
 */
function Notices({ inbox, shown }: ShownProps) {
  const isOneKind = shownQuery(shown).topic !== undefined;
  const { isWide } = useWindowClass();
  const unread = useOwnUnreadCount().data?.unread ?? 0;
  const { unseen, earlier } = groupNotices(inbox.items);
  // What is still unread may be further down than what has loaded: it can be cleared all the same.
  const isFurtherDown = unseen.length === 0 && unread > 0 && !isOneKind;
  const list = (
    <Stack gap={isWide ? 5 : 3}>
      <NoticeGroup
        title={isOneKind ? "Not seen yet" : unseenTitle(Math.max(unread, unseen.length))}
        notices={unseen}
        isCard={!isWide}
        action={isOneKind ? undefined : <MarkAllRead />}
      />
      <NoticeGroup
        title="Earlier"
        notices={earlier}
        isCard={!isWide}
        action={isFurtherDown ? <MarkAllRead /> : undefined}
      />
      <LoadMore
        hasMore={inbox.hasMore}
        loading={inbox.isLoadingMore}
        failed={inbox.loadMoreError}
        onLoadMore={inbox.loadMore}
        testID="notices-load-more"
      />
    </Stack>
  );
  return isWide ? (
    <Card tone="paper" className="rounded-3xl md:px-7 md:pb-5 md:pt-4">
      {list}
    </Card>
  ) : (
    list
  );
}

/** The empty inbox, in the reader's own terms. */
function NoNotices() {
  const me = useMe();
  const isStaff = me.data ? audienceOf(me.data.principal.type) === "staff" : false;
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
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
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
  return <Notices inbox={inbox} shown={shown} />;
}

/** The notices with the pick of which to show over them, once there are any. */
function ShownNotices() {
  const [shown, setShown] = useState<NoticesShown>(EVERYTHING);
  const inbox = useOwnNotifications(shownQuery(shown));
  return (
    <>
      {shown !== EVERYTHING || inbox.items.length > 0 ? (
        <Row>
          <NoticesPick shown={shown} onPick={setShown} />
        </Row>
      ) : null}
      <NoticesBody inbox={inbox} shown={shown} />
    </>
  );
}

/**
 * CP-39's notifications (App-Notifications; W2 slice 2b, D-210; staff too, D-250): what the person has not
 * seen, then what came earlier, newest first, or one kind of it alone. Opening one marks it read and goes to what it is about; "Mark
 * all read" clears the rest. At `/account/notifications`, under More, which carries the unread count; the
 * gear opens CP-39's other half, how each topic reaches them (D-212).
 */
export function NotificationsScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const settings = (
    <Button
      variant="night"
      size={isWide ? "md" : "sm"}
      icon="settings"
      {...link("/account/notification-preferences")}
      accessibilityLabel="Choose what we send you"
      testID="notices-preferences"
    >
      {isWide ? "Choose what we send you" : undefined}
    </Button>
  );
  const back = useBackTo("/account");
  const isListed = useIsListed(false);
  return (
    <Screen
      width="content"
      tabBar={tabBar}
      header={
        <Stack gap={3}>
          {isWide && !isListed ? <BackLink label="Your account" onPress={back} /> : null}
          <ScreenHeader
            size={isWide ? "display" : "title"}
            title="What’s new"
            onBack={isWide ? undefined : back}
            trailing={settings}
          />
        </Stack>
      }
    >
      <PushOfferCard />
      <ShownNotices />
    </Screen>
  );
}
