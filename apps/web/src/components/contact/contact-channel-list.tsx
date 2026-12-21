import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { ReachableChannel } from "./contact-channels";
import { CHAT_ANCHOR_ID } from "./contact-ids";

const CHANNEL_LINK = cn(
  "group flex min-h-13 items-center justify-center gap-2.5 rounded-full border-1.5 border-strong px-4",
  "md:min-h-16 md:justify-start md:gap-4 md:rounded-sm md:border-0 md:border-t md:border-subtle md:px-0",
  focusRingStyles,
);

/**
 * AMPM's channels: outlined pills two across on a phone, a list with a line over each from a tablet. The
 * list is where the site's message links land; with no channel to show it renders nothing.
 */
export function ContactChannelList({
  channels,
}: {
  readonly channels: readonly ReachableChannel[];
}) {
  if (channels.length === 0) return null;
  return (
    <ul
      id={CHAT_ANCHOR_ID}
      className="grid grid-cols-2 gap-2.5 md:flex md:flex-col md:gap-0 md:pt-2"
    >
      {channels.map((channel) => (
        <li key={channel.key}>
          <a href={channel.href} className={CHANNEL_LINK}>
            <SiteIcon name={channel.icon} className="size-5 text-accent md:size-6" />
            <span
              className={cn(
                textStyles({ weight: "bold" }),
                "group-hover:underline md:flex-1 md:text-xl",
              )}
            >
              {channel.label}
            </span>
            <SiteIcon name="arrow-right" className="hidden size-5 text-primary md:block" />
          </a>
        </li>
      ))}
    </ul>
  );
}
