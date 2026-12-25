import { useRouter } from "expo-router";

import { useHotelVerifications } from "@ampm/api-client";
import { formatDay, type VerificationView } from "@ampm/core";
import { Button, Callout, Row, SectionError, Skeleton, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { latestVerification, verificationSourceLabel } from "./hotels-admin.format";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/** When the rates were last checked and how, and when they turn old. */
function RatesChecked({ verifications }: { readonly verifications: readonly VerificationView[] }) {
  const latest = latestVerification(verifications, "rates");
  if (!latest) {
    return (
      <>
        <StatusChip label="Not checked yet" tone="danger" className="self-start" />
        <Text tone="muted">Clients see no price until a season’s rates are checked.</Text>
      </>
    );
  }
  const isOld = latest.status === "stale";
  const how = latest.source ? `, by ${verificationSourceLabel(latest.source).toLowerCase()}` : "";
  return (
    <>
      <Row gap={3} wrap>
        <StatusChip
          label={isOld ? "Old" : "Checked"}
          tone={isOld ? "neutral" : "success"}
          icon={isOld ? "history" : undefined}
        />
        <Text weight="semibold">{`${formatDay(latest.verifiedAt)}${how}`}</Text>
      </Row>
      {latest.nextDueAt ? (
        <Callout
          kind="info"
          title={
            isOld
              ? `They turned old on ${formatDay(latest.nextDueAt)}.`
              : `Rates turn old on ${formatDay(latest.nextDueAt)}.`
          }
        />
      ) : null}
    </>
  );
}

/**
 * The hotel's rates in brief (Admin-Hotel's "Rates"): whether they were checked, when and how, when they
 * turn old, and the way to the rates themselves for a reader of them.
 *
 *   <HotelRatesCard hotelId={id} />
 */
export function HotelRatesCard({ hotelId }: { readonly hotelId: string }) {
  const router = useRouter();
  const rates = { pathname: "/hotels-admin/[hotelId]/rates", params: { hotelId } } as const;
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
        <Skeleton className="h-16 w-full" />
      ) : (
        <RatesChecked verifications={verifications.data} />
      )}
      {canReadRates ? (
        <Button
          variant="secondary"
          size="sm"
          href={rates}
          onPress={() => router.replace(rates)}
          className="self-start"
          testID="hotel-open-rates"
        >
          Open the rates
        </Button>
      ) : null}
    </Panel>
  );
}
