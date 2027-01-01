import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useNotifications } from "@ampm/api-client";
import type { NotificationPage } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { NotificationDetailSheet } from "./notification-detail-sheet";
import { NotificationPanel } from "./notification-panel";
import { NotificationsTable } from "./notifications-table";
import { RecordColumns, usePickedRecord } from "./record-columns";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";

/** The messages, with the open one beside them, or on a sheet where there is no room for both. */
function Messages({ items, nextCursor }: NotificationPage) {
  const { beside, onSheet, pick, closeSheet } = usePickedRecord(items);
  return (
    <>
      <RecordColumns beside={beside ? <NotificationPanel notification={beside} /> : null}>
        <Stack gap={4.5}>
          <NotificationsTable items={items} onOpen={pick} openId={beside?.id} />
          {nextCursor ? <Text tone="muted">{`These are the newest ${items.length}.`}</Text> : null}
        </Stack>
      </RecordColumns>
      <NotificationDetailSheet notification={onSheet} onClose={closeSheet} />
    </>
  );
}

interface BodyProps {
  readonly notifications: UseQueryResult<NotificationPage>;
}

function NotificationsBody({ notifications }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (notifications.isPending) return <RowsLoading testID="notifications-loading" />;
  if (notifications.isError) {
    return (
      <QueryErrorState
        error={notifications.error}
        onRetry={() => void notifications.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the sent messages",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (notifications.data.items.length === 0) {
    return (
      <EmptyState title="Nothing sent yet" description="Messages show here once they go out." />
    );
  }
  return <Messages {...notifications.data} />;
}

export interface NotificationsLogScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The messages AMPM has sent, newest first, in the look of the history: what it was, how it went and
 * whether it arrived. A row opens the whole record, beside the list where there is room. The team reads its own; the Super Admin reads
 * everyone's (the server decides, by `admin.notifications.read`).
 *
 *   <NotificationsLogScreen tabBar={<AppTabBar />} />
 */
export function NotificationsLogScreen({ tabBar }: NotificationsLogScreenProps) {
  const notifications = useNotifications();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Sent messages"
          subtitle="What AMPM has sent, and whether it arrived"
        />
      }
    >
      <NotificationsBody notifications={notifications} />
    </Screen>
  );
}
