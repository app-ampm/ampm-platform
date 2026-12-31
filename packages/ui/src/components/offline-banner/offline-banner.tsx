import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { announcementText, politeLiveRegion, useAnnounce } from "../../hooks/use-announce";
import { useLargeText } from "../../hooks/use-large-text";
import { isHiddenFromVoiceOver } from "../../lib/accessibility-hidden";
import { cn } from "../../lib/cn";
import { TextAction } from "../callout/text-action";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import { offlineBannerStyles } from "./offline-banner.styles";

export interface OfflineBannerProps extends ViewProps {
  /** Updates waiting to sync, which the banner leads with: "3 updates saved on this phone". 0 shows the title. */
  readonly queuedCount?: number | undefined;
  readonly title?: string | undefined;
  /** The second line; defaults to what happens to queued (or future) changes. Empty, there is only one. */
  readonly description?: string | undefined;
  /** No signal, unless it tells of something else that waits. */
  readonly icon?: IconName | undefined;
  /** Adds a retry action at the end of the pill. */
  readonly onRetry?: (() => void) | undefined;
  readonly retryLabel?: string | undefined;
  readonly className?: string;
}

interface BannerTextProps {
  readonly title: string;
  readonly queued: string | undefined;
  readonly description: string;
  readonly isLargeText: boolean;
}

function BannerText({ title, queued, description, isLargeText }: BannerTextProps) {
  return (
    // Shrinks to wrap on a narrow phone; grows in a full-width banner so the retry sits at the end. Large text keeps
    // 112 of its own, and the retry goes under it.
    <View className={cn("shrink grow gap-0.5", isLargeText && "min-w-28")}>
      <Text
        variant="label"
        weight="bold"
        tone="primary"
        // What is safe comes first for the eye; the icon says there is no signal, so it is spoken too.
        accessibilityLabel={queued ? `${title}, ${queued}` : undefined}
      >
        {queued ?? title}
      </Text>
      {description ? (
        <Text variant="bodySmall" tone="body">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The team app's offline banner on its offline-capable screens (tasks, live console, readiness,
 * arrivals): a panel that says what is safe first.
 * Announced politely when it appears and when the count changes (its live region on Android, the
 * page's live region on the web, VoiceOver on iOS: useAnnounce), unless its props hide it from
 * VoiceOver or display none. For a screen that cannot work offline, show OfflineState instead.
 *
 *   {isOffline ? <OfflineBanner queuedCount={queue.length} onRetry={syncNow} /> : null}
 *
 * Over an app that saves nothing on the phone, one line says that nothing is lost:
 *
 *   <OfflineBanner title="No signal. What’s open stays open." description="" />
 */
export function OfflineBanner({
  queuedCount = 0,
  title = uiCopy.offlineBanner.title,
  description,
  icon = "wifi-off",
  onRetry,
  retryLabel = uiCopy.retry,
  className,
  ...rest
}: OfflineBannerProps) {
  const queued = queuedCount > 0 ? uiCopy.offlineBanner.queued(queuedCount) : undefined;
  const body =
    description ??
    (queued ? uiCopy.offlineBanner.description : uiCopy.offlineBanner.idleDescription);
  useAnnounce(
    announcementText(title, queued, body),
    !isHiddenFromVoiceOver({ ...rest, className }),
    { web: true },
  );
  const isLargeText = useLargeText();
  return (
    <View
      {...politeLiveRegion()}
      className={cn(offlineBannerStyles, isLargeText && "flex-wrap", className)}
      {...rest}
    >
      <Icon name={icon} />
      <BannerText title={title} queued={queued} description={body} isLargeText={isLargeText} />
      {onRetry ? <TextAction label={retryLabel} onPress={onRetry} className="self-center" /> : null}
    </View>
  );
}
