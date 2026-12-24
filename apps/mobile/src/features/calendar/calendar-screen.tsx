import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { WEDDINGS_OFF } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { CalendarBody } from "./calendar-body";
import { CalendarHeader } from "./calendar-header";
import { PhoneLinkSheet } from "./phone-link-sheet";
import { useCalendar } from "./use-calendar";
import { useCalendarPermissions } from "./use-calendar-permissions";

export interface CalendarScreenProps {
  readonly tabBar?: ReactNode;
}

function OpenCalendar({ tabBar }: CalendarScreenProps) {
  const state = useCalendar();
  const [isOnPhone, setOnPhone] = useState(false);
  const header = <CalendarHeader state={state} onPhone={() => setOnPhone(true)} />;
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <CalendarBody state={state} />
      <PhoneLinkSheet open={isOnPhone} onClose={() => setOnPhone(false)} />
    </Screen>
  );
}

/** Until it is known who asks, or why it is not. */
function NotYet() {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (!me.isError) return <TableLoading testID="calendar-loading" />;
  return (
    <QueryErrorState
      error={me.error}
      onRetry={() => void me.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to view the calendar" }}
    />
  );
}

/**
 * TW-02, the team's calendar (Admin-Calendar, D-341): a month or a week of the weddings the reader opens, with their
 * functions, hotel visits, and what is due from them and from the families. Nothing is added here: each thing is
 * written where it belongs, and opens there.
 *
 *   <CalendarScreen tabBar={<AppTabBar />} />
 */
export function CalendarScreen({ tabBar }: CalendarScreenProps) {
  const { isOff, canOpen } = useCalendarPermissions();
  // Someone without weddings is told so by the server's own answer, as on every page.
  if (canOpen !== undefined && !isOff) return <OpenCalendar tabBar={tabBar} />;
  return (
    <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Calendar" />}>
      {isOff ? <EmptyState {...WEDDINGS_OFF} testID="calendar-off" /> : <NotYet />}
    </Screen>
  );
}
