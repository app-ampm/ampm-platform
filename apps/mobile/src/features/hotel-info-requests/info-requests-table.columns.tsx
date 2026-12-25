import { use } from "react";

import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

import { useRoomForAllColumns } from "../hotels-admin/use-room-for-all-columns";
import {
  activityText,
  infoRequestHotelName,
  infoRequestKindLabel,
  isLinkExpired,
  requestChip,
  requestPlace,
} from "./info-requests.format";
import { SectionsBar } from "./sections-bar";

/*
 * The hotel forms' columns (Admin-Forms, TW-99): the hotel and its place, the form's own number and
 * whether it is the hotel's first, the sections done, and where it stands with when anything last changed.
 * The number's column waits for the boards' width; each row stacks itself below 768.
 */

type Column = DataTableColumn<HotelInfoRequestSummaryView>;

const HOTEL: Column = {
  key: "hotel",
  header: "Hotel",
  width: 180,
  grow: true,
  render: (request) => (
    <>
      <Text weight="extrabold">{infoRequestHotelName(request)}</Text>
      <Text tone="muted" className="text-md">
        {requestPlace(request)}
      </Text>
    </>
  ),
};

const FORM: Column = {
  key: "reference",
  header: "Form",
  width: 148,
  render: (request) => (
    <Stack gap={0}>
      <Text className="tabular-nums">{request.reference}</Text>
      <Text tone="muted" className="text-md">
        {infoRequestKindLabel(request.kind)}
      </Text>
    </Stack>
  ),
};

const SECTIONS: Column = {
  key: "sections",
  header: "Sections",
  width: 150,
  render: (request) => <SectionsBar sectionsDone={request.sectionsDone} />,
};

/** Where the form stands: plain words in the team's new look, a chip before it. */
function Standing({ request }: { readonly request: HotelInfoRequestSummaryView }) {
  const isPlain = use(TeamLookContext) !== null;
  return isPlain ? (
    <Text weight="bold">{requestChip(request).label}</Text>
  ) : (
    <StatusChip {...requestChip(request)} />
  );
}

const STATUS: Column = {
  key: "status",
  header: "Status",
  width: 160,
  render: (request) => (
    <Stack gap={1}>
      <Standing request={request} />
      {request.isTest ? <StatusChip label="A test" tone="neutral" size="sm" /> : null}
      <Text tone={isLinkExpired(request) ? "alert" : "muted"} className="text-md">
        {activityText(request, new Date())}
      </Text>
    </Stack>
  ),
};

/** Without the form's own number, which its card carries. */
export const REQUEST_COLUMNS: readonly Column[] = [HOTEL, SECTIONS, STATUS];

export const REQUEST_WIDE_COLUMNS: readonly Column[] = [HOTEL, FORM, SECTIONS, STATUS];

/** The columns for this window. */
export function useRequestColumns(): readonly Column[] {
  return useRoomForAllColumns() ? REQUEST_WIDE_COLUMNS : REQUEST_COLUMNS;
}
