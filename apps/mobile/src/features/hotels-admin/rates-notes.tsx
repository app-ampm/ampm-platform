import type { UseQueryResult } from "@tanstack/react-query";

import type { HotelStaffDetail, VerificationView } from "@ampm/core";
import { Columns, FactList, SectionError, Skeleton, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { bookingTermFacts } from "./hotel-facts.format";
import { InternalHint } from "./internal-hint";
import { ratesChecks } from "./rate-lines.format";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/** What the hotel asks of a booking: whole hotel or not, fewest rooms and nights. For the team only. */
function TermsCard({ hotel }: { readonly hotel: HotelStaffDetail }) {
  const facts = bookingTermFacts(hotel);
  const { canEditHotel } = useHotelRecordPermissions();
  return (
    <Panel title="Terms" tone="night" testID="rates-terms">
      <InternalHint text="Only the team sees these" />
      {facts.length > 0 ? (
        <FactRows items={facts} />
      ) : (
        <Text tone="muted">
          {canEditHotel ? "None yet. Add them with Edit, at the top of the page." : "None yet."}
        </Text>
      )}
    </Panel>
  );
}

/** Each time the rates were checked, newest first; the record names no one, so neither does this. */
function ChecksCard({ checks }: { readonly checks: UseQueryResult<VerificationView[]> }) {
  if (checks.isError) {
    return (
      <SectionError title="Checks" error={checks.error} onRetry={() => void checks.refetch()} />
    );
  }
  const items = ratesChecks(checks.data ?? [], new Date());
  return (
    <Panel title="Checks" tone="night" testID="rates-verification">
      {checks.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {checks.data && items.length === 0 ? (
        <Text tone="muted">These rates have not been checked yet.</Text>
      ) : null}
      {items.length > 0 ? <FactList items={items} /> : null}
    </Panel>
  );
}

export interface RatesNotesProps {
  readonly hotel: HotelStaffDetail | undefined;
  readonly checks: UseQueryResult<VerificationView[]>;
}

/**
 * Under the rates (Admin-Rates): the hotel's booking terms, and each time its rates were checked.
 *
 *   <RatesNotes hotel={hotel.data} checks={verifications} />
 */
export function RatesNotes({ hotel, checks }: RatesNotesProps) {
  return (
    <Columns gap={4.5} align="start" testID="rates-split">
      {hotel ? <TermsCard key="terms" hotel={hotel} /> : null}
      <ChecksCard key="checks" checks={checks} />
    </Columns>
  );
}
