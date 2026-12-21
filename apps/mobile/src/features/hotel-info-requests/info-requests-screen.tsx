import { useState, type ReactNode } from "react";
import { useCanGoBack, useRouter } from "expo-router";

import { useHotelInfoRequests, type CursorListResult } from "@ampm/api-client";
import type { HotelInfoRequestSummaryView } from "@ampm/core";
import {
  Button,
  Columns,
  DataTable,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { TableCard, TableLoading } from "../hotels-admin/table-card";
import { useDestinationPermissions } from "../hotels-admin/use-destination-permissions";
import {
  InfoRequestFilters,
  InfoRequestFilterSheet,
  isFiltered,
  NO_REQUEST_FILTERS,
  type RequestFilters,
} from "./info-requests-filters";
import { useRequestColumns } from "./info-requests-table.columns";
import { requestRowSummary } from "./info-requests.format";
import { InviteHotelSheet } from "./invite-hotel-sheet";
import { RequestDetailSheet } from "./request-detail-sheet";
import { RequestSidePanel } from "./request-side-panel";
import { hasSubmission } from "./review-moves";
import { useInfoRequestPermissions } from "./use-info-request-permissions";

type Request = HotelInfoRequestSummaryView;
type Requests = CursorListResult<Request>;

interface TableProps {
  readonly requests: Requests;
  /** The form shown beside the list, on a desktop. */
  readonly chosen: Request | undefined;
  readonly onOpen: (request: Request) => void;
}

/** The forms on the paper card, and their next-page footer. */
function RequestsTable({ requests, chosen, onOpen }: TableProps) {
  const columns = useRequestColumns();
  return (
    <Stack gap={4}>
      <TableCard testID="requests-table">
        <DataTable
          columns={columns}
          rows={requests.items}
          keyExtractor={(request) => request.id}
          onRowPress={onOpen}
          selectedKey={chosen?.id}
          rowAccessibilityLabel={requestRowSummary}
        />
      </TableCard>
      <LoadMore
        hasMore={requests.hasMore}
        loading={requests.isLoadingMore}
        failed={requests.loadMoreError}
        onLoadMore={requests.loadMore}
        testID="requests-load-more"
      />
    </Stack>
  );
}

interface BodyProps {
  readonly requests: Requests;
  readonly filtered: boolean;
  readonly onOpen: (request: Request) => void;
  readonly onClearFilters: () => void;
  readonly canUpdate: boolean;
}

/** The list, and on a desktop the chosen form beside it: the first one until another is pressed. */
function LoadedRequests({
  requests,
  onOpen,
  canUpdate,
}: Omit<BodyProps, "filtered" | "onClearFilters">) {
  const { isDesktop } = useWindowClass();
  const [chosenId, setChosenId] = useState<string | null>(null);
  if (!isDesktop) return <RequestsTable requests={requests} chosen={undefined} onOpen={onOpen} />;
  const chosen = requests.items.find(({ id }) => id === chosenId) ?? requests.items[0];
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="requests-split">
      <RequestsTable
        key="list"
        requests={requests}
        chosen={chosen}
        onOpen={({ id }) => setChosenId(id)}
      />
      {chosen ? <RequestSidePanel key={chosen.id} request={chosen} canUpdate={canUpdate} /> : null}
    </Columns>
  );
}

function RequestsBody({ requests, filtered, onClearFilters, ...loaded }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (requests.isPending) return <TableLoading testID="requests-loading" />;
  if (requests.isError) {
    return (
      <QueryErrorState
        error={requests.error}
        onRetry={requests.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the hotel forms" }}
        notFound={{ title: "Your role can’t open the hotel forms", icon: "lock" }}
      />
    );
  }
  if (requests.items.length > 0) return <LoadedRequests requests={requests} {...loaded} />;
  if (filtered) {
    return (
      <EmptyState
        reason="noMatch"
        title="No forms match"
        action={{ label: "Show them all", onPress: onClearFilters }}
        testID="requests-empty-filtered"
      />
    );
  }
  return (
    <EmptyState
      title="No forms yet"
      description="Send one to a hotel, and it fills in its own details."
      testID="requests-empty"
    />
  );
}

function RequestsHeader({ onSend }: { readonly onSend: (() => void) | undefined }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { isRailExpanded } = useWindowClass();
  const goBack = (): void => (canGoBack ? router.back() : router.replace("/hotels-admin"));
  return (
    <ScreenHeader
      title="Hotel forms"
      subtitle="Hotels fill in their own details from a private link. You check before anything shows."
      // The full menu lists the hotels above this page, so only narrower windows need the way back.
      onBack={isRailExpanded ? undefined : goBack}
      backLabel="Back to hotels"
      actions={
        onSend ? (
          <Button icon="send" onPress={onSend} testID="requests-send">
            Send a form
          </Button>
        ) : undefined
      }
    />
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

/**
 * Where a row opens below a desktop: a form the hotel has sent back on its own page to read, a new hotel's,
 * which has no record yet, on a sheet, and any other on its hotel's page, whose panel acts on it.
 */
function useOpenRequest(onNewHotel: (request: Request) => void) {
  const router = useRouter();
  return (request: Request): void => {
    const { id: requestId, hotelId, status } = request;
    if (hasSubmission(status)) {
      router.push({ pathname: "/hotels-admin/requests/[requestId]", params: { requestId } });
      return;
    }
    if (hotelId === null) return onNewHotel(request);
    router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } });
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

export interface InfoRequestsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Hotel forms (Admin-Forms, TW-99, D-188 §7): every form sent to a hotel, newest first, 50 a page, by quick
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
  const open = useOpenRequest(setOpened);
  const closeSheet = (): void => setSheet(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<RequestsHeader onSend={canCreate ? () => setSheet("send") : undefined} />}
    >
      <Stack gap={5}>
        <InfoRequestFilters
          filters={filters}
          onChange={setFilters}
          onMore={() => setSheet("filters")}
        />
        <RequestsBody
          requests={requests}
          filtered={isFiltered(filters)}
          onOpen={open}
          onClearFilters={() => setFilters(NO_REQUEST_FILTERS)}
          canUpdate={canUpdate}
        />
      </Stack>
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
        reference={opened?.reference ?? ""}
        canUpdate={canUpdate}
        onClose={() => setOpened(null)}
      />
    </Screen>
  );
}
