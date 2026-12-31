import type { UseQueryResult } from "@tanstack/react-query";

import type { HotelStaffDetail, RateCardView, VerificationView } from "@ampm/core";
import { Button, FactList, InternalPanel, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { bookingTermFacts } from "./hotel-facts.format";
import { ratesChecks, seasonAge, seasonNote } from "./rate-lines.format";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

type Checks = UseQueryResult<VerificationView[]>;

/** The other times this hotel's rates were checked, newest first; the record names no one, so neither does this. */
function OtherChecks({
  card,
  checks,
}: {
  readonly card: RateCardView | undefined;
  readonly checks: readonly VerificationView[];
}) {
  const others = ratesChecks(
    checks.filter(({ id }) => id !== card?.verificationId),
    new Date(),
  );
  if (others.length === 0) return null;
  return (
    <Stack gap={1.5} className="pt-2">
      <Text variant="subheading" accessibilityRole="header">
        {card?.verificationId ? "Other checks" : "Checks so far"}
      </Text>
      <FactList items={others} />
    </Stack>
  );
}

/** How old the rates on the page are, what that means for clients, and every other check of them. */
function AgePanel({
  card,
  checks,
}: {
  readonly card: RateCardView | undefined;
  readonly checks: Checks;
}) {
  if (checks.isError) {
    return (
      <SectionError title="Checks" error={checks.error} onRetry={() => void checks.refetch()} />
    );
  }
  if (checks.isPending) return <Skeleton className="h-48 w-full rounded-md" />;
  const age = card ? seasonAge(card, checks.data, new Date()) : null;
  return (
    <Panel title={age?.title ?? "Not checked yet"} testID="rates-verification">
      {age && age.facts.length > 0 ? <FactRows isNarrow items={age.facts} /> : null}
      <Text className="text-md">
        {card
          ? seasonNote(card.status)
          : "Clients see no price until a season’s rates are checked."}
      </Text>
      <OtherChecks card={card} checks={checks.data} />
    </Panel>
  );
}

/**
 * The one thing to do on the page (ARateCard's "Did you just check these?"): mark a season that is new or old as
 * checked, which is what shows its prices to clients.
 */
function CheckNow({
  card,
  onVerify,
}: {
  readonly card: RateCardView;
  readonly onVerify: () => void;
}) {
  return (
    <Panel title="Did you just check these?" tone="ivory" testID="rates-check-now">
      <Text className="text-md">
        Say how you checked them. Clients see the prices and the new date straight away.
      </Text>
      <Button
        size="lg"
        fullWidth
        onPress={onVerify}
        className="mt-2"
        testID={`rate-card-${card.id}-verify`}
      >
        Mark as checked
      </Button>
    </Panel>
  );
}

/** What the hotel asks of a booking: whole hotel or not, fewest rooms and nights. For the team only. */
function TermsPanel({ hotel }: { readonly hotel: HotelStaffDetail }) {
  const facts = bookingTermFacts(hotel);
  const { canEditHotel } = useHotelRecordPermissions();
  return (
    <InternalPanel label="Booking terms. Only the team sees this" testID="rates-terms">
      {facts.length > 0 ? (
        <FactRows isNarrow items={facts} />
      ) : (
        <Text tone="muted" className="text-md">
          {canEditHotel ? "None yet. Add them with Edit, at the top of the page." : "None yet."}
        </Text>
      )}
    </InternalPanel>
  );
}

/** Where the season's rates came from and the team's notes on them (RESTRICTED), in the team-only panel. */
function SeasonNotes({ card }: { readonly card: RateCardView }) {
  const facts = [
    card.source ? { key: "source", label: "Came from", value: card.source } : null,
    card.internalNotes ? { key: "notes", label: "Our notes", value: card.internalNotes } : null,
  ].flatMap((fact) => fact ?? []);
  if (facts.length === 0) return null;
  return (
    <InternalPanel
      label="About these rates. Only the team sees this"
      testID={`rate-card-${card.id}-internal`}
    >
      <FactRows isNarrow items={facts} />
    </InternalPanel>
  );
}

export interface RatesNotesProps {
  readonly hotel: HotelStaffDetail | undefined;
  /** The season on the page; undefined for a hotel without one. */
  readonly card: RateCardView | undefined;
  readonly checks: Checks;
  /** Opens Mark as checked; undefined for a season that needs none and a reader who may not. */
  readonly onVerify: (() => void) | undefined;
}

/**
 * Beside the rates (ARateCard): how old they are, the card that marks them as checked, and what only the team sees of
 * them and of the hotel's booking terms.
 *
 *   <RatesNotes hotel={hotel.data} card={card} checks={verifications} onVerify={openVerify} />
 */
export function RatesNotes({ hotel, card, checks, onVerify }: RatesNotesProps) {
  return (
    <>
      <AgePanel card={card} checks={checks} />
      {card && onVerify ? <CheckNow card={card} onVerify={onVerify} /> : null}
      {card ? <SeasonNotes card={card} /> : null}
      {hotel ? <TermsPanel hotel={hotel} /> : null}
    </>
  );
}
