import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useMarkAllNotificationsRead,
  useMe,
  useOwnNotifications,
  useOwnUnreadCount,
} from "@ampm/api-client";
import {
  Button,
  Card,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { audienceOf } from "@/navigation/routes";
import { useGoToSignIn } from "@/navigation/sign-in";

import { NoticeRow } from "./notice-row";
import { groupNoticesByDay } from "./notices.format";
import { PushOfferCard } from "./push/push-offer-card";

type Inbox = ReturnType<typeof useOwnNotifications>;

/** "Mark all read", while something is unread; it refreshes the list and the badge. */
function MarkAllRead() {
  const unread = useOwnUnreadCount().data?.unread ?? 0;
  const markAll = useMarkAllNotificationsRead();
  if (unread === 0) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={markAll.isPending}
      onPress={() => markAll.mutate()}
      testID="notices-mark-all"
    >
      Mark all read
    </Button>
  );
}

/** The inbox by day, each day a glass card of rows, then Load more. */
function NoticeDays({ inbox }: { readonly inbox: Inbox }) {
  const days = groupNoticesByDay(inbox.items, new Date());
  return (
    <Stack gap={4}>
      {days.map((day) => (
        <Stack key={day.label} gap={2}>
          <Text variant="eyebrow" accessibilityRole="header">
            {day.label}
          </Text>
          <Card padding="sm" className="py-1">
            {day.notices.map((notice, index) => (
              <NoticeRow key={notice.id} notice={notice} isFirst={index === 0} />
            ))}
          </Card>
        </Stack>
      ))}
      <LoadMore
        hasMore={inbox.hasMore}
        loading={inbox.isLoadingMore}
        failed={inbox.loadMoreError}
        onLoadMore={inbox.loadMore}
        testID="notices-load-more"
      />
    </Stack>
  );
}

/** The empty inbox, in the reader's own terms. */
function NoNotices() {
  const me = useMe();
  const isStaff = me.data ? audienceOf(me.data.principal.type) === "staff" : false;
  return (
    <EmptyState
      icon="inbox"
      title="No notifications yet"
      description={
        isStaff
          ? "New enquiries, clients' decisions and follow-ups for you arrive here."
          : "AMPM tells you here when a request moves on or your plan changes."
      }
      testID="notices-empty"
    />
  );
}

/** Loading, error and empty, then the notices. */
function NoticesBody({ inbox }: { readonly inbox: Inbox }) {
  const goToSignIn = useGoToSignIn();
  if (inbox.isPending) {
    return (
      <Card padding="sm" testID="notices-loading">
        <Stack gap={2}>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </Stack>
      </Card>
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
    return <NoNotices />;
  }
  return <NoticeDays inbox={inbox} />;
}

/**
 * CP-39's notifications (W2 slice 2b, D-210; staff too, D-250): a person's own in-app notices, read and
 * unread, grouped by day, newest first. Opening one marks it read and goes to what it is about; "Mark
 * all read" clears the rest. At `/account/notifications`, under More, which carries the unread count;
 * Preferences opens CP-39's other half, how each topic reaches them (D-212).
 */
export function NotificationsScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const router = useRouter();
  const inbox = useOwnNotifications();
  return (
    <Screen
      width="content"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Notifications"
          onBack={() => router.back()}
          trailing={<MarkAllRead />}
          actions={
            <Button
              variant="night"
              size="sm"
              onPress={() => router.push("/account/notification-preferences")}
              testID="notices-preferences"
            >
              Preferences
            </Button>
          }
        />
      }
    >
      <PushOfferCard />
      <NoticesBody inbox={inbox} />
    </Screen>
  );
}
