import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { ReachableChannel } from "./contact-channels";
import { CHAT_ANCHOR_ID } from "./contact-ids";

const CHANNEL_LINK = cn(
  "group flex min-h-13 items-center gap-4 rounded-sm border-t border-subtle",
  focusRingStyles,
);

/**
 * AMPM's channels, a line over each. The list is where the site's message links land; with no channel to show it renders
 * nothing.
 */
export function ContactChannelList({
  channels,
}: {
  readonly channels: readonly ReachableChannel[];
}) {
  if (channels.length === 0) return null;
  return (
    <ul id={CHAT_ANCHOR_ID} className="flex flex-col">
      {channels.map((channel) => (
        <li key={channel.key}>
          <a href={channel.href} className={CHANNEL_LINK}>
            <SiteIcon name={channel.icon} className="size-5 text-accent" />
            <span
              className={cn(textStyles({ weight: "semibold" }), "flex-1 group-hover:underline")}
            >
              {channel.label}
            </span>
            <SiteIcon name="arrow-right" className="size-5 text-accent" />
          </a>
        </li>
      ))}
    </ul>
  );
}
