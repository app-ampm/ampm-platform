import { useHotelMedia, useHotelVerifications } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { Button, Skeleton, Text, type PageLink } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { hotelStanding, type HotelStanding } from "./hotel-standing";
import { latestVerification } from "./hotels-admin.format";
import { ReadinessLines } from "./readiness-lines";
import { useHotelLinks } from "./use-hotel-links";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/** The way to what comes next, for a reader who may do it there; null leaves only the client's view. */
function useNextStep(
  hotelId: string,
  next: HotelStanding["next"],
): { readonly label: string; readonly link: PageLink } | null {
  const { edit, section } = useHotelLinks(hotelId);
  const { canEditHotel, canReadPhotos, canReadRates, photos } = useHotelRecordPermissions();
  if (next === "form" && canEditHotel) return { label: "Edit the hotel", link: edit };
  if (next === "photos" && canReadPhotos && photos.canCreate) {
    return { label: "Add photos", link: section("media") };
  }
  if (next === "rates" && canReadRates) {
    return { label: "Open the rates", link: section("rates") };
  }
  return null;
}

/** What the card offers: the next step on its dark button, and always the hotel as a client has it. */
function StandingButtons({
  hotelId,
  next,
}: {
  readonly hotelId: string;
  readonly next: HotelStanding["next"];
}) {
  const { preview } = useHotelLinks(hotelId);
  const step = useNextStep(hotelId, next);
  return (
    <>
      {step ? (
        <Button size="lg" fullWidth {...step.link} className="mt-2" testID="hotel-next-step">
          {step.label}
        </Button>
      ) : null}
      <Button
        variant={step ? "link" : "primary"}
        size={step ? "sm" : "lg"}
        fullWidth={!step}
        {...preview}
        className={step ? "self-start" : "mt-2"}
        testID="hotel-preview-as-client"
      >
        See what clients see
      </Button>
    </>
  );
}

/**
 * How the hotel stands with its clients (AHotelEdit's "Everything’s filled in"), the page's one ivory card: what it
 * still needs or how old its rates are, with the way to see to it, and the way to the page clients have.
 *
 *   <HotelStandingCard hotel={hotel} />
 */
export function HotelStandingCard({ hotel }: { readonly hotel: HotelStaffDetail }) {
  const media = useHotelMedia(hotel.id);
  const checks = useHotelVerifications(hotel.id);
  if (media.isPending || checks.isPending) return <Skeleton className="h-56 w-full rounded-md" />;
  const { title, text, missing, next } = hotelStanding(
    {
      hotel,
      photos: media.data?.items,
      rates: checks.data ? (latestVerification(checks.data, "rates") ?? null) : undefined,
    },
    new Date(),
  );
  return (
    <Panel title={title} tone="ivory" testID="hotel-standing">
      <Text className="text-md">{text}</Text>
      {missing.length > 0 ? <ReadinessLines lines={missing} testID="hotel-missing" /> : null}
      <StandingButtons hotelId={hotel.id} next={next} />
    </Panel>
  );
}
