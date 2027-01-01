import type { ReactNode } from "react";
import { useRouter, type Href } from "expo-router";

import { staffAccessFor, useMe, useStaffHotel } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { PageColumns } from "@/components/page-columns";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { HotelProfileFields } from "./hotel-profile-fields";
import { HotelProfileSaveBar } from "./hotel-profile-save-bar";
import { hotelDetailsHref, hotelRecordFacts } from "./hotel-record.format";
import { SwitchOnSheet } from "./switch-on-sheet";
import { useDestinationPermissions } from "./use-destination-permissions";
import { useHotelProfileForm } from "./use-hotel-profile-form";
import { useSwitchOn } from "./use-switch-on";

/** What someone whose role changes no hotel is told, before they have typed anything. */
const NOT_FOR_THIS_ROLE = {
  icon: "lock",
  title: "Not available for your role",
  description: "The Hotel team adds hotels and keeps them up to date.",
} as const;

/** The way to Destinations for a role that may add one: the form waits under it for the way back. */
function useAddDestination(): (() => void) | undefined {
  const router = useRouter();
  const { canCreate } = useDestinationPermissions();
  return canCreate ? () => router.push("/hotels-admin/destinations") : undefined;
}

/** A hotel being added (`null`) or changed: its parts, and Save at the foot of the page. */
function HotelForm({ hotel }: { readonly hotel: HotelStaffDetail | null }) {
  const router = useRouter();
  const back = useBackTo(hotel ? hotelDetailsHref(hotel.id) : "/hotels-admin");
  const addDestination = useAddDestination();
  const form = useHotelProfileForm(hotel);
  const page = useUnsavedPage(form.isChanged);
  const goOn = (hotelId: string): void =>
    page.moveOn(() => (hotel ? back() : router.replace(hotelDetailsHref(hotelId))));
  const switchOn = useSwitchOn(hotel, form, () => form.save(goOn));
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader
          title={hotel ? `Edit ${hotel.name}` : "Add a hotel"}
          subtitle={
            hotel
              ? hotelRecordFacts(hotel)
              : "Only its name and place are needed now. The rest can wait."
          }
          onBack={back}
          backLabel={hotel ? "The hotel" : "Hotels"}
        />
      }
      footer={
        <HotelProfileSaveBar
          isNew={hotel === null}
          isChanged={form.isChanged}
          isSaving={form.isSaving}
          onSave={switchOn.onSave}
        />
      }
    >
      <HotelProfileFields form={form} hotel={hotel} onAddDestination={addDestination} />
      <SwitchOnSheet {...switchOn.sheet} />
      <UnsavedSheet {...page} />
    </Screen>
  );
}

function FormLoading() {
  return (
    <PageColumns
      look="close"
      main={
        <Stack gap={9}>
          <Skeleton className="h-96 w-full rounded-md" />
          <Skeleton className="h-72 w-full rounded-md" />
        </Stack>
      }
      side={<Skeleton className="h-72 w-full rounded-md" />}
      testID="hotel-form-loading"
    />
  );
}

/** The form once the hotel has been read; what is typed then outlives any later read of it, a failed one included. */
function EditHotel({ hotelId }: { readonly hotelId: string }) {
  const hotel = useStaffHotel(hotelId);
  const back = useBackTo(hotelDetailsHref(hotelId));
  const goToSignIn = useGoToSignIn();
  if (hotel.data) return <HotelForm hotel={hotel.data} />;
  return (
    <Screen
      width="wide"
      header={<ScreenHeader title="Edit hotel" onBack={back} backLabel="The hotel" />}
    >
      {hotel.isError ? (
        <QueryErrorState
          error={hotel.error}
          onRetry={() => void hotel.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to change this hotel" }}
        />
      ) : (
        <FormLoading />
      )}
    </Screen>
  );
}

/** Keeps the form from a role that may not save it. Until `/me` answers it stays open: the server decides. */
function RoleGate({
  action,
  title,
  home,
  children,
}: {
  readonly action: "create" | "update";
  readonly title: string;
  readonly home: Href;
  readonly children: ReactNode;
}) {
  const me = useMe().data;
  const mayNot =
    me !== undefined && !staffAccessFor(me).can(`hotels.hotel_profiles_client_fields.${action}`);
  return (
    <FormGate
      title={title}
      signInTitle="Sign in to change hotels"
      home={home}
      closed={mayNot ? NOT_FOR_THIS_ROLE : undefined}
    >
      {children}
    </FormGate>
  );
}

export interface HotelProfileScreenProps {
  /** The hotel to change; left out to add one. */
  readonly hotelId?: string | undefined;
}

/**
 * Adds a hotel to the catalogue, or changes one's profile, on a page of its own (H1.1b, D-178): who it
 * is, where it is and how guests reach it, who sees it, its event space, its food and drink, its booking
 * terms (internal) and, for someone who may set them, AMPM's rating and notes. Leaving asks first while
 * anything is not saved, and so does switching it on for clients while something they need is missing. The server derives the slug from the name (it never changes after) and checks
 * every field again. Rooms, venues, contacts and photos have pages and forms of their own.
 *
 *   <HotelProfileScreen />                    // a new hotel
 *   <HotelProfileScreen hotelId={hotelId} />  // one already in the catalogue
 */
export function HotelProfileScreen({ hotelId }: HotelProfileScreenProps) {
  if (hotelId === undefined)
    return (
      <RoleGate action="create" title="Add a hotel" home="/hotels-admin">
        <HotelForm hotel={null} />
      </RoleGate>
    );
  return (
    <RoleGate action="update" title="Edit hotel" home={hotelDetailsHref(hotelId)}>
      <EditHotel hotelId={hotelId} />
    </RoleGate>
  );
}
