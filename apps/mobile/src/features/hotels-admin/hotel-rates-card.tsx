import { useHotelVerifications } from "@ampm/api-client";
import { formatDay, type VerificationView } from "@ampm/core";
import { Button, SectionError, Skeleton, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";

import { latestVerification, verificationSourceLabel } from "./hotels-admin.format";
import { useHotelLinks } from "./use-hotel-links";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/** When the rates were last checked and how, and when they turn old. */
function RatesChecked({ verifications }: { readonly verifications: readonly VerificationView[] }) {
  const latest = latestVerification(verifications, "rates");
  if (!latest) {
    return (
      <>
        <StatusMark label="Not checked yet" tone="danger" />
        <Text className="text-md">Clients see no price until a season’s rates are checked.</Text>
      </>
    );
  }
  const isOld = latest.status === "stale";
  const facts: (FactRow | null)[] = [
    {
      key: "checked",
      label: "Checked on",
      value: formatDay(latest.verifiedAt),
      trailing: isOld ? <StatusMark label="Old" tone="danger" /> : undefined,
    },
    latest.source
      ? { key: "how", label: "How", value: verificationSourceLabel(latest.source) }
      : null,
    latest.nextDueAt
      ? {
          key: "old",
          label: isOld ? "Turned old on" : "Goes old on",
          value: formatDay(latest.nextDueAt),
        }
      : null,
  ];
  return <FactRows isNarrow items={facts.filter((fact): fact is FactRow => fact !== null)} />;
}

/**
 * How old the hotel's rates are, on its own page (ARateCard's "Checked on 2 December"): the day they were checked and
 * how, the day they go old, and the way to the rates themselves for a reader of them.
 *
 *   <HotelRatesCard hotelId={id} />
 */
export function HotelRatesCard({ hotelId }: { readonly hotelId: string }) {
  const { section } = useHotelLinks(hotelId);
  const verifications = useHotelVerifications(hotelId);
  const { canReadRates } = useHotelRecordPermissions();
  if (verifications.isError) {
    return (
      <SectionError
        title="Rates"
        error={verifications.error}
        onRetry={() => void verifications.refetch()}
      />
    );
  }
  return (
    <Panel title="Rates" testID="hotel-rates-card">
      {verifications.isPending ? (
        <Skeleton className="h-36 w-full rounded-md" />
      ) : (
        <RatesChecked verifications={verifications.data} />
      )}
      {canReadRates ? (
        <Button
          variant="link"
          size="sm"
          {...section("rates")}
          className="self-start"
          testID="hotel-open-rates"
        >
          Open the rates
        </Button>
      ) : null}
    </Panel>
  );
}
