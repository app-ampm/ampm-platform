import { useRouter } from "expo-router";

import { useMarkNotificationRead } from "@ampm/api-client";
import type { NotificationView } from "@ampm/core";
import { Badge, ListItem } from "@ampm/ui";

import { isUnread, noticeCopy, noticeTime } from "./notices.format";

interface NoticeRowProps {
  readonly notice: NotificationView;
  /** The first row under a day's heading sits clear of the card's stroke. */
  readonly isFirst: boolean;
}

/**
 * One notice: what happened, the time it came, and a peacock "New" while unread. Opening it marks it read
 * and goes to its subject; one with nothing to open is marked read in place.
 */
export function NoticeRow({ notice, isFirst }: NoticeRowProps) {
  const router = useRouter();
  const markRead = useMarkNotificationRead();
  const copy = noticeCopy(notice);
  const unread = isUnread(notice);
  const time = noticeTime(notice.createdAt);
  const open = (): void => {
    if (unread) markRead.mutate(notice.id);
    if (copy.href) router.push(copy.href);
  };
  const said = [unread ? "Unread" : null, copy.title, copy.body, time].filter(Boolean).join(". ");
  return (
    <ListItem
      tone="plain"
      title={copy.title}
      subtitle={copy.body ?? undefined}
      meta={time}
      trailing={unread ? <Badge label="New" tone="highlight" /> : null}
      showChevron={copy.href !== null}
      onPress={unread || copy.href ? open : undefined}
      accessibilityLabel={said}
      className={isFirst ? "border-t-0" : undefined}
      testID={`notice-${notice.id}`}
    />
  );
}
