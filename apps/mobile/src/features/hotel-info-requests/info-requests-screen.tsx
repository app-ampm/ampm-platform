import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { useHotelInfoRequests } from "@ampm/api-client";
import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Button, Screen, Stack, useLayoutAt, type PressTarget } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useDestinationPermissions } from "../hotels-admin/use-destination-permissions";
import { RequestsBody, type Requests } from "./info-requests-body";
import {
  InfoRequestFilterSheet,
  isFiltered,
  NO_REQUEST_FILTERS,
  quickViewOf,
  type InfoRequestFiltersProps,
  type RequestFilters,
} from "./info-requests-filters";
import { RequestsChips, RequestsFiltersButton, RequestsTools } from "./info-requests-tools";
import { infoRequestHotelName } from "./info-requests.format";
import { InviteHotelSheet } from "./invite-hotel-sheet";
import { RequestDetailSheet } from "./request-detail-sheet";
import { firstToDo } from "./requests-list.format";
import { hasSubmission } from "./review-moves";
import { useInfoRequestPermissions } from "./use-info-request-permissions";

type Request = HotelInfoRequestSummaryView;

interface HeaderProps extends InfoRequestFiltersProps {
  readonly onSend: (() => void) | undefined;
  /** Nothing on the page waits, so sending a form is the thing to do: its button is the gold one. */
  readonly isSendMain: boolean;
}

/** The page's name with Send a form, and what narrows the list: under the title on a phone, in a row at a desk. */
function RequestsHeader({ onSend, isSendMain, ...filters }: HeaderProps) {
  const isWide = useLayoutAt("md");
  const goBack = useBackTo("/hotels-admin");
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const send = { label: "Send a form", testID: "requests-send" };
  return (
    <Stack gap={isWide ? 6 : 4}>
      <TeamListHeader
        title="Hotel forms"
        subtitle="Hotels fill in their own details from a private link. You check before anything shows."
        onBack={isListed ? undefined : goBack}
        add={onSend && isSendMain ? { ...send, press: { onPress: onSend } } : undefined}
        actions={
          <>
            {onSend && !isSendMain ? (
              <Button variant="secondary" onPress={onSend} testID={send.testID}>
                {send.label}
              </Button>
            ) : null}
            {isWide ? null : <RequestsFiltersButton {...filters} isPhone />}
          </>
        }
      />
      {isWide ? <RequestsTools {...filters} /> : <RequestsChips {...filters} />}
    </Stack>
  );
}

/** The list's filters, as the API takes them: tests only for the Super Admin. */
function listQuery(filters: RequestFilters, canMakeTests: boolean) {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.chase ? { chase: filters.chase } : {}),
    ...(canMakeTests && filters.includeTests ? { includeTests: true } : {}),
  };
}

/** What the list holds: the quick view's own words, or that Filters picked it. */
function listTitle(filters: RequestFilters): string {
  if (!isFiltered(filters)) return "Every form";
  const view = quickViewOf(filters);
  return view === undefined || view.key === "all" ? "The forms you picked" : view.label;
}

/**
 * Where a row opens below a desktop: a form the hotel has sent back on its own page to read, a new hotel's,
 * which has no record yet, on a sheet, and any other on its hotel's page, whose panel acts on it.
 */
function useRequestPress(onNewHotel: (request: Request) => void) {
  const link = usePageLink();
  return (request: Request): PressTarget => {
    const { id: requestId, hotelId, status } = request;
    if (hasSubmission(status))
      return link({ pathname: "/hotels-admin/requests/[requestId]", params: { requestId } });
    if (hotelId === null) return { onPress: () => onNewHotel(request) };
    return link({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } });
  };
}

/** The Send a form sheet (a new hotel's), with the ways out of it to a hotel and to the places. */
function SendForm({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const router = useRouter();
  const { canCreate: canAddDestination } = useDestinationPermissions();
  const addDestination = (): void => {
    onClose();
    router.push("/hotels-admin/destinations");
  };
  return (
    <InviteHotelSheet
      open={open}
      onClose={onClose}
      onOpenHotel={(hotelId) =>
        router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } })
      }
      onAddDestination={canAddDestination ? addDestination : undefined}
    />
  );
}

/** Whether nothing in a list that is there waits for a reader who may act on it. */
const isQuiet = (requests: Requests, canUpdate: boolean): boolean =>
  !requests.isPending && !(canUpdate && firstToDo(requests.items));

export interface InfoRequestsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Hotel forms (AChecks, TW-99, D-188 §7): every form sent to a hotel, newest first, 50 a page, by quick
 * view or by every filter in a sheet; the Super Admin may show the tests, left out by default. On a desktop
 * the chosen form stands beside the list with its actions; below that a row opens it. Send a form asks a
 * hotel that is not in the list yet. Readers of `hotels.info_requests.read`; gated server-side.
 *
 *   <InfoRequestsScreen tabBar={<AppTabBar />} />
 */
export function InfoRequestsScreen({ tabBar }: InfoRequestsScreenProps) {
  const { canMakeTests, canUpdate, canCreate } = useInfoRequestPermissions();
  const [filters, setFilters] = useState<RequestFilters>(NO_REQUEST_FILTERS);
  const [sheet, setSheet] = useState<"filters" | "send" | null>(null);
  const [opened, setOpened] = useState<Request | null>(null);
  const requests = useHotelInfoRequests(listQuery(filters, canMakeTests), {
    keepPreviousData: true,
  });
  const pressOf = useRequestPress(setOpened);
  const closeSheet = (): void => setSheet(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <RequestsHeader
          filters={filters}
          onChange={setFilters}
          onMore={() => setSheet("filters")}
          onSend={canCreate ? () => setSheet("send") : undefined}
          isSendMain={isQuiet(requests, canUpdate)}
        />
      }
    >
      <RequestsBody
        requests={requests}
        title={listTitle(filters)}
        isFiltered={isFiltered(filters)}
        pressOf={pressOf}
        onClearFilters={() => setFilters(NO_REQUEST_FILTERS)}
        canUpdate={canUpdate}
      />
      <InfoRequestFilterSheet
        open={sheet === "filters"}
        filters={filters}
        onChange={setFilters}
        onClose={closeSheet}
        showTests={canMakeTests}
      />
      {canCreate ? <SendForm open={sheet === "send"} onClose={closeSheet} /> : null}
      <RequestDetailSheet
        requestId={opened?.id ?? null}
        title={opened ? infoRequestHotelName(opened) : ""}
        canUpdate={canUpdate}
        onClose={() => setOpened(null)}
      />
    </Screen>
  );
}
