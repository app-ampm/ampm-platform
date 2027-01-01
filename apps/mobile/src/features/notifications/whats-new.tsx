import { useMarkNotificationRead, useOwnNotifications } from "@ampm/api-client";
import { formatNearDay, relativeDay, type NotificationView } from "@ampm/core";
import { Link, ListItem, cn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { isUnread, noticeCopy } from "./notices.format";

const LATEST = 3;

/** "Today", "Yesterday", "27 December". */
function dayOf(createdAt: string, now: Date): string {
  const day = relativeDay(createdAt, now);
  return day === "Today" || day === "Yesterday" ? day : formatNearDay(createdAt, now);
}

/** One of them: the day, what happened, and the way to it. */
function LatestRow({ notice }: { readonly notice: NotificationView }) {
  const link = usePageLink();
  const markRead = useMarkNotificationRead();
  const { title, href } = noticeCopy(notice);
  const unread = isUnread(notice);
  const page = href ? link(href) : undefined;
  const open = (): void => {
    if (unread) markRead.mutate(notice.id);
    page?.onPress();
  };
  const day = dayOf(notice.createdAt, new Date());
  return (
    <ListItem
      tone="plain"
      title={day}
      subtitle={title}
      href={page?.href}
      onPress={unread || page ? open : undefined}
      accessibilityLabel={[unread ? "Unread" : null, title, day].filter(Boolean).join(". ")}
      testID={`latest-${notice.id}`}
    />
  );
}

export interface WhatsNewProps {
  /** The page's one ivory card, unless something on it waits for the reader. */
  readonly isIvory: boolean;
  readonly className?: string | undefined;
}

/**
 * The last few things AMPM told the person, on a wide home (APortal's "Latest"), with the way to them all. Quiet
 * while there is nothing, or when they don't load: the notices have a page of their own.
 *
 *   <WhatsNew isIvory={step === null} />
 */
export function WhatsNew({ isIvory, className }: WhatsNewProps) {
  const { items } = useOwnNotifications({ limit: LATEST });
  if (items.length === 0) return null;
  return (
    <Panel
      title="Latest"
      tone={isIvory ? "ivory" : "night"}
      className={cn("md:px-7 md:py-7", className)}
      trailing={
        <Link href="/account/notifications" variant="standalone" testID="whats-new-all">
          See them all
        </Link>
      }
      testID="whats-new"
    >
      {items.slice(0, LATEST).map((notice) => (
        <LatestRow key={notice.id} notice={notice} />
      ))}
    </Panel>
  );
}
