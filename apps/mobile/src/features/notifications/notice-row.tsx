import { View } from "react-native";

import { useMarkNotificationRead } from "@ampm/api-client";
import type { NotificationView } from "@ampm/core";
import { ListItem, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { isUnread, noticeCopy, noticeTime } from "./notices.format";

/**
 * One notice (AAlerts): what happened, when, and a gold dot until it is seen. Opening it marks it read and goes to its
 * subject; one with nothing to open is marked read in place.
 */
export function NoticeRow({ notice }: { readonly notice: NotificationView }) {
  const link = usePageLink();
  const markRead = useMarkNotificationRead();
  const copy = noticeCopy(notice);
  const unread = isUnread(notice);
  const time = noticeTime(notice.createdAt, new Date());
  const page = copy.href ? link(copy.href) : undefined;
  const open = (): void => {
    if (unread) markRead.mutate(notice.id);
    page?.onPress();
  };
  const said = [unread ? "Unread" : null, copy.title, copy.body, time].filter(Boolean).join(". ");
  return (
    <ListItem
      tone="plain"
      title={copy.title}
      titleLines={2}
      subtitle={copy.body ?? undefined}
      trailing={
        <View className="flex-row items-center gap-2.5">
          {unread ? <View className="h-2 w-2 rounded-full bg-brand" testID="unread-dot" /> : null}
          <Text className="text-sm tabular-nums">{time}</Text>
        </View>
      }
      href={page?.href}
      onPress={unread || page ? open : undefined}
      showChevron={page !== undefined}
      accessibilityLabel={said}
      testID={`notice-${notice.id}`}
    />
  );
}
