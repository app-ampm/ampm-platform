import { View } from "react-native";

import { useMarkNotificationRead } from "@ampm/api-client";
import type { NotificationView } from "@ampm/core";
import { Icon, ListItem, Text, cn } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { isUnread, noticeCopy, noticeIcon, noticeTime } from "./notices.format";

interface NoticeRowProps {
  readonly notice: NotificationView;
  /** On a phone each notice is a card of its own: paper while it is unread, night after. */
  readonly isCard: boolean;
  /** The first row on a shared card has no rule over it. */
  readonly isFirst: boolean;
}

/** What it is about, as an icon on a tile: gold while it is unread, peacock after. */
function NoticeTile({ notice }: { readonly notice: NotificationView }) {
  const unread = isUnread(notice);
  return (
    <View
      className={cn(
        "h-13 w-13 items-center justify-center rounded",
        unread ? "bg-brand" : "bg-highlight",
      )}
    >
      <Icon name={noticeIcon(notice.templateKey)} tone={unread ? "onBrand" : "onHighlight"} />
    </View>
  );
}

/**
 * One notice (App-Notifications): what it is about, what happened, and when. Opening it marks it read and
 * goes to its subject; one with nothing to open is marked read in place.
 */
export function NoticeRow({ notice, isCard, isFirst }: NoticeRowProps) {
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
      tone={isCard ? (unread ? "paper" : "night") : "plain"}
      leading={<NoticeTile notice={notice} />}
      title={copy.title}
      titleLines={2}
      subtitle={copy.body ?? undefined}
      trailingAlign="start"
      trailing={
        <Text weight="bold" tone="muted" className="text-xs tabular-nums">
          {time}
        </Text>
      }
      href={page?.href}
      onPress={unread || page ? open : undefined}
      accessibilityLabel={said}
      className={cn("gap-3.5", !isCard && isFirst && "border-t-0")}
      testID={`notice-${notice.id}`}
    />
  );
}
