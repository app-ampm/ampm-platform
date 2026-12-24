import {
  formatDayRange,
  type WeddingClientRecords,
  type WeddingProjectLinkChoice,
} from "@ampm/core";
import { Checkbox, Stack, Text } from "@ampm/ui";

import { staffEnquiryBadge } from "@/features/consultancy-admin/consultancy-admin.format";

export interface ClientRecord {
  readonly id: string;
  readonly label: string;
  readonly detail?: string | undefined;
}

export interface RecordGroup {
  /** The kind, as the choice a wedding is sent names it. */
  readonly key: keyof WeddingProjectLinkChoice;
  readonly heading: string;
  readonly records: readonly ClientRecord[];
}

/**
 * A client's records on no wedding yet, by kind; a kind with none is left out.
 *
 * @example
 * recordGroups(setup).map(({ heading }) => heading); // ["Hotel enquiries", "Agreements"]
 */
export function recordGroups(client: WeddingClientRecords): readonly RecordGroup[] {
  const groups: readonly RecordGroup[] = [
    {
      key: "enquiryIds",
      heading: "Hotel enquiries",
      records: client.enquiries.map(({ id, hotel, status, dateFrom, dateTo }) => ({
        id,
        label: hotel.name,
        detail: `${formatDayRange(dateFrom, dateTo)}, ${staffEnquiryBadge[status].label.toLowerCase()}`,
      })),
    },
    {
      key: "savedHotelIds",
      heading: "Saved hotels",
      records: client.savedHotels.map(({ id, hotel, destinationName }) => ({
        id,
        label: hotel.name,
        detail: destinationName,
      })),
    },
    {
      key: "serviceAgreementIds",
      heading: "Agreements",
      records: client.serviceAgreements.map(({ id, serviceName }) => ({ id, label: serviceName })),
    },
  ];
  return groups.filter(({ records }) => records.length > 0);
}

export interface RecordChecklistProps {
  readonly group: RecordGroup;
  readonly isTaken: (id: string) => boolean;
  readonly onTake: (id: string, isTaken: boolean) => void;
  /** One that always comes, so it can't be unticked. */
  readonly alwaysId?: string | null | undefined;
}

/**
 * One kind of a client's records, each with a box to tick for the wedding to take it.
 *
 *   <RecordChecklist group={group} isTaken={(id) => ticked.has(id)} onTake={tick} />
 */
export function RecordChecklist({ group, isTaken, onTake, alwaysId }: RecordChecklistProps) {
  return (
    <Stack gap={1.5}>
      <Text weight="bold" tone="muted" className="text-md">
        {group.heading}
      </Text>
      {group.records.map(({ id, label, detail }) => (
        <Checkbox
          key={id}
          checked={id === alwaysId || isTaken(id)}
          onCheckedChange={(isOn) => onTake(id, isOn)}
          disabled={id === alwaysId}
          label={label}
          description={detail}
          testID={`wedding-takes-${id}`}
        />
      ))}
    </Stack>
  );
}
