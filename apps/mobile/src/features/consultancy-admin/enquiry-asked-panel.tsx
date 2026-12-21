import { useServiceTypes } from "@ampm/api-client";
import { formatDay, formatDayRange, type HotelEnquiryStaffDetailView } from "@ampm/core";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { guestsLabel } from "../consultancy/consultancy.format";
import { statusWords } from "./consultancy-admin.format";

type Enquiry = Pick<
  HotelEnquiryStaffDetailView,
  | "dateFrom"
  | "dateTo"
  | "datesFlexible"
  | "guestEstimate"
  | "roomsRequired"
  | "functionsSummary"
  | "requestedServices"
  | "submittedAt"
  | "createdAt"
>;

/** What the client asked for, row by row; the services by the names given. */
function askedRows(enquiry: Enquiry, services: readonly string[]): FactRow[] {
  const { roomsRequired, functionsSummary } = enquiry;
  return [
    {
      key: "dates",
      label: "Dates",
      value: formatDayRange(enquiry.dateFrom, enquiry.dateTo),
      detail: enquiry.datesFlexible ? "They can move" : undefined,
    },
    { key: "guests", label: "Guests", value: guestsLabel(enquiry.guestEstimate) },
    { key: "rooms", label: "Rooms", value: roomsRequired ? `${roomsRequired} rooms` : null },
    ...(functionsSummary ? [{ key: "planning", label: "Planning", value: functionsSummary }] : []),
    ...(services.length > 0
      ? [{ key: "help", label: "Help with", value: services.join(", ") }]
      : []),
    { key: "sent", label: "Sent", value: formatDay(enquiry.submittedAt ?? enquiry.createdAt) },
  ];
}

/**
 * What the client asked for, to read at a glance: the dates and whether they can move, the guests and
 * rooms, what is planned, the help they ticked and when it came in. Their own words are over the
 * proposal (`EnquiryQuestion`).
 */
export function EnquiryAskedPanel({ enquiry }: { readonly enquiry: Enquiry }) {
  const types = useServiceTypes();
  const services = enquiry.requestedServices.map(
    (key) => types.data?.items.find((type) => type.serviceKey === key)?.name ?? statusWords(key),
  );
  return (
    <Panel title="What they asked for" testID="enquiry-request-card">
      <FactRows items={askedRows(enquiry, services)} />
    </Panel>
  );
}
