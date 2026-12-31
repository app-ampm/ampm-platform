import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useStaffAccess,
  useStaffDashboard,
  useVerificationQueue,
  type VerificationQueueFilters,
} from "@ampm/api-client";
import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { RecordVerificationsSheet, type RecordTarget } from "./record-verifications-sheet";
import { QueueBody } from "./verification-queue-body";
import { VerificationQueueFilterRow } from "./verification-queue-filters";
import { hotelQueueRows, queueNote, type HotelToCheck } from "./verification-queue.format";

/** The page's name with how many hotels have old rates, and the way back while the menu does not list the page. */
function QueueHeader({ isAll }: { readonly isAll: boolean }) {
  const goBack = useBackTo("/hotels-admin");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const counts = useStaffDashboard().data?.hotels ?? undefined;
  return (
    <ScreenHeader
      title="Rates to check"
      subtitle={queueNote({ isAll, counts })}
      onBack={isListed ? undefined : goBack}
      backLabel="Back to hotels"
    />
  );
}

export interface VerificationQueueScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * What needs checking again across the hotels (AChecks, TW-24; D-235): each active hotel with something old or soon to
 * be, the oldest first, filtered by place and by what is checked, or every check with Show all. A row opens the record
 * sheet for its hotel, where several things are marked at once, for the roles that record (HT, SA); for anyone else it
 * opens the hotel. Gated server-side.
 *
 *   <VerificationQueueScreen tabBar={<AppTabBar />} />
 */
export function VerificationQueueScreen({ tabBar }: VerificationQueueScreenProps) {
  const router = useRouter();
  const [filters, setFilters] = useState<VerificationQueueFilters>({});
  const [target, setTarget] = useState<RecordTarget | null>(null);
  const queue = useVerificationQueue(filters);
  const canRecord = useStaffAccess().can("hotels.verifications.create");
  const isAll = filters.all === "true";
  const openHotel = (hotelId: string): void => {
    setTarget(null);
    router.push({ pathname: "/hotels-admin/[hotelId]", params: { hotelId } });
  };
  const onPress = ({ hotelId, hotelName, groups }: HotelToCheck): void => {
    if (!canRecord) return openHotel(hotelId);
    setTarget({ hotelId, hotelName, group: groups[0] ?? "rates" });
  };
  return (
    <Screen width="wide" tabBar={tabBar} header={<QueueHeader isAll={isAll} />}>
      <Stack gap={6}>
        <VerificationQueueFilterRow filters={filters} onChange={setFilters} />
        <QueueBody queue={queue} isAll={isAll} canRecord={canRecord} onPress={onPress} />
      </Stack>
      <RecordVerificationsSheet
        target={target}
        queued={hotelQueueRows(queue.items, target?.hotelId ?? "")}
        onClose={() => setTarget(null)}
        onOpenHotel={openHotel}
      />
    </Screen>
  );
}
