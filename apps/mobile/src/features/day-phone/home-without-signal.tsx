import type { ReactNode } from "react";

import { useStaffDashboard, useWeddings } from "@ampm/api-client";
import { indiaDay } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { YoursToday } from "@/features/tasks/yours-today";
import { weddingHref, weddingTodayHref } from "@/features/weddings/weddings.format";
import { WeddingsPhoneList } from "@/features/weddings/weddings-phone-list";
import { usePageLink } from "@/navigation/use-page-link";

import { useIsCutOff } from "./use-is-cut-off";

/** As many as one page of the list holds: far more than anybody works on in one week. */
const ALL = { limit: 100 } as const;

function KeptWeddings({ children }: { readonly children: ReactNode }) {
  const link = usePageLink();
  const weddings = useWeddings(ALL);
  if (weddings.items.length === 0) return children;
  const today = indiaDay(new Date());
  // On its own days a wedding opens on the page its day is run from.
  const isOn = (projectId: string): boolean =>
    weddings.items.some(
      ({ id, dateFrom, dateTo }) => id === projectId && dateFrom <= today && dateTo >= today,
    );
  return (
    <Stack gap={5} testID="home-without-signal">
      <Stack gap={1.5}>
        <Text variant="heading" accessibilityRole="header" className="text-3xl">
          {weddings.items.length === 1 ? "Your wedding still opens" : "Your weddings still open"}
        </Text>
        <Text tone="muted">
          The checks, the run of show, the incidents and your own tasks are on this phone.
        </Text>
      </Stack>
      <WeddingsPhoneList
        weddings={weddings.items}
        linkTo={(projectId) =>
          link(isOn(projectId) ? weddingTodayHref(projectId) : weddingHref(projectId))
        }
        hasNext={false}
      />
      <YoursToday />
    </Stack>
  );
}

/**
 * The team's home on a phone that is cut off before it could read the day (App-Offline): the weddings it keeps, each a
 * press away, and what is theirs to do. Everywhere else, and where nothing is kept, the page it is put round.
 *
 *   <HomeWithoutSignal><TeamHome me={me} /></HomeWithoutSignal>
 */
export function HomeWithoutSignal({ children }: { readonly children: ReactNode }) {
  const isCutOff = useIsCutOff();
  const { data } = useStaffDashboard();
  return isCutOff && data === undefined ? <KeptWeddings>{children}</KeptWeddings> : children;
}
