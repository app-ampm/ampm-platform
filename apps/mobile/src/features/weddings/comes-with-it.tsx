import { formatDayRange, type WeddingAccountSetup } from "@ampm/core";
import { Checkbox, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { staffEnquiryBadge } from "@/features/consultancy-admin/consultancy-admin.format";

import type { WeddingFieldsProps, WeddingForm } from "./use-wedding-form";

const TITLE = "What comes with it";

interface ClientRecord {
  readonly id: string;
  readonly label: string;
  readonly detail?: string | undefined;
}

interface RecordGroup {
  readonly key: string;
  readonly heading: string;
  readonly records: readonly ClientRecord[];
}

/** The client's records that are on no wedding yet, by kind; a kind with none is left out. */
function recordGroups(setup: WeddingAccountSetup): readonly RecordGroup[] {
  return [
    {
      key: "enquiries",
      heading: "Hotel enquiries",
      records: setup.enquiries.map(({ id, hotel, status, dateFrom, dateTo }) => ({
        id,
        label: hotel.name,
        detail: `${formatDayRange(dateFrom, dateTo)}, ${staffEnquiryBadge[status].label.toLowerCase()}`,
      })),
    },
    {
      key: "hotels",
      heading: "Saved hotels",
      records: setup.savedHotels.map(({ id, hotel, destinationName }) => ({
        id,
        label: hotel.name,
        detail: destinationName,
      })),
    },
    {
      key: "agreements",
      heading: "Agreements",
      records: setup.serviceAgreements.map(({ id, serviceName }) => ({ id, label: serviceName })),
    },
  ].filter(({ records }) => records.length > 0);
}

type ChecklistProps = Pick<WeddingFieldsProps, "draft" | "patch"> & { readonly group: RecordGroup };

function Checklist({ group, draft, patch }: ChecklistProps) {
  const setTaken = (id: string, isTaken: boolean): void =>
    patch({
      leftOut: isTaken ? draft.leftOut.filter((left) => left !== id) : [...draft.leftOut, id],
    });
  return (
    <Stack gap={1.5}>
      <Text weight="bold" tone="muted" className="text-md">
        {group.heading}
      </Text>
      {group.records.map(({ id, label, detail }) => {
        // The wedding's own agreement always comes, ticked or not.
        const isMain = id === draft.agreementId;
        return (
          <Checkbox
            key={id}
            checked={isMain || !draft.leftOut.includes(id)}
            onCheckedChange={(isTaken) => setTaken(id, isTaken)}
            disabled={isMain}
            label={label}
            description={detail}
            testID={`wedding-takes-${id}`}
          />
        );
      })}
    </Stack>
  );
}

/**
 * What the client already has with AMPM and the new wedding takes with it (AC-06.2): their hotel
 * enquiries, saved hotels and agreements, all of them unless one is unticked.
 *
 *   <ComesWithIt form={form} />
 */
export function ComesWithIt({ form }: { readonly form: WeddingForm }) {
  const { setup, fields } = form;
  if (!fields.draft.client) return null;
  if (setup.isError) {
    return <SectionError title={TITLE} error={setup.error} onRetry={() => void setup.refetch()} />;
  }
  const groups = setup.data ? recordGroups(setup.data) : null;
  return (
    <Panel title={TITLE} testID="wedding-takes">
      {groups === null ? <Skeleton className="h-24 w-full" /> : null}
      {groups?.length === 0 ? (
        <Text tone="muted">They have nothing with us yet that isn’t on a wedding.</Text>
      ) : null}
      <Stack gap={4}>
        {groups?.map((group) => (
          <Checklist key={group.key} group={group} draft={fields.draft} patch={fields.patch} />
        ))}
      </Stack>
      {fields.errors.link ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {fields.errors.link}
        </Text>
      ) : null}
    </Panel>
  );
}
