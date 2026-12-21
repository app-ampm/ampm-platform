import { useRouter } from "expo-router";

import {
  useMe,
  useSaveHotel,
  useSavedHotelIds,
  useSavedHotels,
  useUnsaveHotel,
} from "@ampm/api-client";
import {
  countWord,
  HOTEL_COMPARE_MAX,
  HOTEL_COMPARE_MIN,
  type EntitlementModule,
  type HotelView,
} from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

import { compareHref } from "@/navigation/discovery-tabs";

/** What the account may do from the hotel page. The interface only hides; the server still decides. */
export interface HotelPagePermissions {
  /** It keeps saved hotels it may change (a read-only list, after a downgrade, shows no save). */
  readonly canSave: boolean;
  /** It may open a hotel-assistance request (CP-07), which is a write too. */
  readonly canRequest: boolean;
}

/** The hotel page's actions from `/me`; none while it loads or when it fails. */
export function useHotelPagePermissions(): HotelPagePermissions {
  const me = useMe();
  const modules = me.data?.entitlements.modules ?? [];
  const readOnly = me.data?.entitlements.readOnlyModules ?? [];
  const writes = (module: EntitlementModule) =>
    modules.includes(module) && !readOnly.includes(module);
  return { canSave: writes("saved_hotels"), canRequest: writes("hotel_assistance") };
}

/**
 * Whether the hotel is saved, and the toggle that adds or removes it. `isSaved` comes from the
 * complete saved-ids lookup (useSavedHotelIds), so a hotel saved anywhere on the list, not only on its
 * first page, reads as saved. While the lookup loads or if it fails the hotel reads as unsaved, a brief and
 * benign default (saving again is a server-idempotent no-op). Saving or removing invalidates the
 * `["hotels","saved"]` prefix, which the ids lookup shares, so the heart flips once the mutation settles.
 */
function useSavedToggle(hotel: HotelView) {
  const toast = useToast();
  const savedIds = useSavedHotelIds();
  const save = useSaveHotel(hotel.id);
  const unsave = useUnsaveHotel(hotel.id);
  const isSaved = savedIds.ids.has(hotel.id);
  const toggle = (): void => {
    const mutation = isSaved ? unsave : save;
    mutation.mutate(undefined, {
      onError: () => toast.show({ title: "Could not update your saved hotels", tone: "danger" }),
    });
  };
  return { isSaved, toggle, pending: save.isPending || unsave.isPending };
}

/** The heart/button label. In a repeated LIST control (B12) a hotel name makes each action's target unambiguous (WCAG 2.4.4); the single detail page omits it. */
const savedLabel = (isSaved: boolean, hotelName?: string): string =>
  hotelName
    ? isSaved
      ? `${hotelName}, saved`
      : `Save ${hotelName}`
    : isSaved
      ? "Saved"
      : "Save hotel";

export interface SaveButtonProps {
  readonly hotel: HotelView;
  /**
   * Fills its bar or card: `flex-1`, `self-stretch`.
   */
  readonly className?: string | undefined;
}

/**
 * The save as the page's one main action, for an account that may keep a list but not ask about dates.
 * Saved, it turns peacock; pressing it again removes the hotel.
 */
export function SaveButton({ hotel, className }: SaveButtonProps) {
  const { isSaved, toggle, pending } = useSavedToggle(hotel);
  return (
    <Button
      variant={isSaved ? "highlight" : "primary"}
      icon="heart"
      iconFilled={isSaved}
      loading={pending}
      onPress={toggle}
      className={className}
    >
      {savedLabel(isSaved)}
    </Button>
  );
}

export interface SaveHeartButtonProps {
  readonly hotel: HotelView;
  /** In a list, the spoken name says which hotel. */
  readonly namedLabel?: boolean;
  /** `sm` over a picture, `lg` beside the name on a paper card, where only an outline shows. */
  readonly size?: "sm" | "lg";
}

/**
 * The same toggle as the heart over a picture: a pearl circle, gold with a filled heart once the hotel is
 * saved. On a result card (B12) pass
 * `namedLabel` so the accessible name carries the hotel, since the list repeats the control (WCAG 2.4.4).
 */
export function SaveHeartButton({ hotel, namedLabel = false, size = "sm" }: SaveHeartButtonProps) {
  const { isSaved, toggle, pending } = useSavedToggle(hotel);
  return (
    <Button
      variant={isSaved ? "primary" : size === "lg" ? "secondary" : "paper"}
      size={size}
      icon="heart"
      iconFilled={isSaved}
      loading={pending}
      accessibilityLabel={savedLabel(isSaved, namedLabel ? hotel.name : undefined)}
      onPress={toggle}
      className="self-end"
    />
  );
}

export interface AskAboutDatesButtonProps {
  readonly hotel: Pick<HotelView, "id">;
  /** "Ask about my dates", or the dates themselves where there is room. */
  readonly label: string;
  /** Fills its bar or card: `flex-1`, `self-stretch`. */
  readonly className?: string | undefined;
}

/**
 * The hotel page's one main action for an account that may ask: it opens an enquiry about this hotel
 * (CP-07), and AMPM's hotel team checks the dates.
 */
export function AskAboutDatesButton({ hotel, label, className }: AskAboutDatesButtonProps) {
  const router = useRouter();
  return (
    <Button
      size="lg"
      onPress={() => router.push(`/portal/requests/new?hotelId=${hotel.id}`)}
      className={className}
      testID="hotel-ask"
    >
      {label}
    </Button>
  );
}

/**
 * "Compare my three": the saved hotels side by side (CP-06, the compare takes only saved ones), or the
 * list to pick from when there are too many. Only once this hotel is saved with another beside it.
 */
export function CompareButton({ hotel }: { readonly hotel: HotelView }) {
  const router = useRouter();
  const savedIds = useSavedHotelIds();
  const saved = useSavedHotels();
  const count = savedIds.ids.size;
  if (!savedIds.ids.has(hotel.id) || count < HOTEL_COMPARE_MIN) return null;
  return (
    <Button
      variant="secondary"
      onPress={() => router.push(compareHref(saved.items))}
      className="self-stretch"
      testID="hotel-compare"
    >
      {count > HOTEL_COMPARE_MAX ? "Compare saved hotels" : `Compare my ${countWord(count)}`}
    </Button>
  );
}

export interface RequestForHotelsButtonProps {
  readonly hotelIds: readonly string[];
  /** "Ask about all three". */
  readonly label: string;
  readonly size?: "sm" | "md";
}

/**
 * Ask AMPM about several hotels at once (CP-06 → CP-07, W5 slice 5c): the hotels side by side open the
 * enquiry preselected, one enquiry each. Only for an account that may ask.
 */
export function RequestForHotelsButton({
  hotelIds,
  label,
  size = "md",
}: RequestForHotelsButtonProps) {
  const router = useRouter();
  const { canRequest } = useHotelPagePermissions();
  if (!canRequest || hotelIds.length === 0) return null;
  const params = { hotelIds: hotelIds.join(",") };
  return (
    <Button
      variant="secondary"
      size={size}
      onPress={() => router.push({ pathname: "/portal/requests/new", params })}
      testID="compare-request"
    >
      {label}
    </Button>
  );
}

/**
 * No hotel yet (CP-03 → CP-07, W5 slice 5c): the request wizard opens on "help me choose" in this
 * destination, which becomes a chat with the Hotel team. Only for an account that may ask.
 */
export function HelpMeChooseButton({
  destinationId,
  fullWidth = false,
}: {
  readonly destinationId: string;
  readonly fullWidth?: boolean;
}) {
  const router = useRouter();
  const { canRequest } = useHotelPagePermissions();
  if (!canRequest) return null;
  return (
    <Button
      variant="secondary"
      onPress={() => router.push({ pathname: "/portal/requests/new", params: { destinationId } })}
      fullWidth={fullWidth}
      testID="destination-help-choose"
    >
      Ask AMPM about this place
    </Button>
  );
}
