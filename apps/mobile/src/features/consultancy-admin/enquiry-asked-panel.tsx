import { useAssistanceServices } from "@ampm/api-client";
import { formatDay, formatDayRange, type HotelEnquiryStaffDetailView } from "@ampm/core";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { guestsLabel } from "../consultancy/consultancy.format";
import { serviceNames } from "../consultancy/assistance-request.form";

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
 * rooms, what is planned, the help they ticked and when it came in. Their own words are in what has been
 * said (`EnquiryActivity`).
 */
export function EnquiryAskedPanel({ enquiry }: { readonly enquiry: Enquiry }) {
  const catalogue = useAssistanceServices();
  const services = serviceNames(enquiry.requestedServices, catalogue.data?.items ?? []);
  return (
    <Panel title="What they asked for" testID="enquiry-request-card">
      <FactRows items={askedRows(enquiry, services)} />
    </Panel>
  );
}
