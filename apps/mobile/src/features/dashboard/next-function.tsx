import { Pressable } from "react-native";

import { useTeamCalendar } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { cn, focusRingStyles, pagePress, Text } from "@ampm/ui";

import { CALENDAR_HREF, entryHref } from "@/features/calendar/calendar.format";
import { staffPagesFor } from "@/navigation/staff-areas";
import { hasTeamLook } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import { daysAhead, nextFunction } from "./team-home.format";

export interface NextFunctionProps {
  readonly me: MeResponse;
  readonly now: Date;
}

/**
 * The next function of the weddings the reader opens, on the photograph over the team's home (ADashboard). Nothing while
 * none is within the fourteen days the page reads.
 *
 *   <NextFunction me={me} now={now} />
 */
export function NextFunction({ me, now }: NextFunctionProps) {
  const link = usePageLink();
  const enabled = hasTeamLook(me) && staffPagesFor(me).has(CALENDAR_HREF);
  const { data } = useTeamCalendar(daysAhead(now), { enabled });
  const next = nextFunction(data?.entries ?? [], now);
  if (!next) return null;
  const { over, title, detail, entry } = next;
  return (
    <Pressable
      {...pagePress(link(entryHref(entry)))}
      accessibilityLabel={`${over}: ${title}. ${detail}`}
      className={cn(
        "max-w-96 gap-1.5 rounded-md border border-strong bg-surface/80 px-6 py-5 active:opacity-80",
        focusRingStyles,
      )}
      testID="home-next-function"
    >
      <Text weight="semibold" tone="accent" className="text-sm">
        {over}
      </Text>
      <Text variant="heading" accessibilityRole="none">
        {title}
      </Text>
      <Text className="text-md">{detail}</Text>
    </Pressable>
  );
}
