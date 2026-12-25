import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useNotifications } from "@ampm/api-client";
import type { NotificationPage, NotificationView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { NotificationDetailSheet } from "./notification-detail-sheet";
import { NotificationsTable } from "./notifications-table";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";

interface BodyProps {
  readonly notifications: UseQueryResult<NotificationPage>;
  readonly onOpen: (notification: NotificationView) => void;
}

function NotificationsBody({ notifications, onOpen }: BodyProps) {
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
  const { items, nextCursor } = notifications.data;
  if (items.length === 0) {
    return (
      <EmptyState title="Nothing sent yet" description="Every message AMPM sends shows here." />
    );
  }
  return (
    <Stack gap={4.5}>
      <NotificationsTable items={items} onOpen={onOpen} />
      {nextCursor ? <Text tone="muted">{`These are the newest ${items.length}.`}</Text> : null}
    </Stack>
  );
}

export interface NotificationsLogScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The messages AMPM has sent, newest first, in the look of the history: what it was, how it went and
 * whether it arrived. A row opens the whole record. The team reads its own; the Super Admin reads
 * everyone's (the server decides, by `admin.notifications.read`).
 *
 *   <NotificationsLogScreen tabBar={<AppTabBar />} />
 */
export function NotificationsLogScreen({ tabBar }: NotificationsLogScreenProps) {
  const notifications = useNotifications();
  const [selected, setSelected] = useState<NotificationView | null>(null);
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
      <NotificationsBody notifications={notifications} onOpen={setSelected} />
      <NotificationDetailSheet notification={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}
