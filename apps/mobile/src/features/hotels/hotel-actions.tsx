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
import { Button, FilterChip, useToast } from "@ampm/ui";

import { compareHref } from "@/navigation/discovery-tabs";
import { usePageLink } from "@/navigation/use-page-link";

/** What the account may do from the hotel page. The interface only hides; the server still decides. */
export interface HotelPagePermissions {
  /** It keeps saved hotels it may change (a read-only list, after a downgrade, shows no save). */
  readonly canSave: boolean;
  /** It may open a hotel-assistance request (CP-07), which is a write too. */
  readonly canRequest: boolean;
  /** A demo: what it asks goes to AMPM, who talks to them, and no hotel is asked. */
  readonly isDemo?: boolean | undefined;
}

/** The hotel page's actions from `/me`; none while it loads or when it fails. */
export function useHotelPagePermissions(): HotelPagePermissions {
  const me = useMe();
  const modules = me.data?.entitlements.modules ?? [];
  const readOnly = me.data?.entitlements.readOnlyModules ?? [];
  const writes = (module: EntitlementModule) =>
    modules.includes(module) && !readOnly.includes(module);
  return {
    canSave: writes("saved_hotels"),
    canRequest: writes("hotel_assistance"),
    isDemo: me.data?.principal.type === "demo",
  };
}

/**
 * Whether the hotel is saved, and the toggle that adds or removes it. `isSaved` comes from the
 * complete saved-ids lookup (useSavedHotelIds), so a hotel saved anywhere on the list, not only on its
 * first page, reads as saved. While the lookup loads or if it fails the hotel reads as unsaved, a brief and
 * benign default (saving again is a server-idempotent no-op). The lookup says it at once (D-464), so the heart flips
 * as it is pressed; the next press counts once this one is answered.
 */
function useSavedToggle(hotel: HotelView) {
  const toast = useToast();
  const savedIds = useSavedHotelIds();
  const save = useSaveHotel(hotel.id);
  const unsave = useUnsaveHotel(hotel.id);
  const isSaved = savedIds.ids.has(hotel.id);
  const toggle = (): void => {
    if (save.isPending || unsave.isPending) return;
    const mutation = isSaved ? unsave : save;
    mutation.mutate(undefined, {
      onError: () => toast.show({ title: "Could not update your saved hotels", tone: "danger" }),
    });
  };
  return { isSaved, toggle };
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
  /** Fills its bar or card: `flex-1`, `self-stretch`. */
  readonly className?: string | undefined;
}

/**
 * The save as the page's one gold button, for an account that may keep a list but not ask about dates. Saved, it is
 * brown with a gold line, as anything chosen is; pressing it again removes the hotel.
 */
export function SaveButton({ hotel, className }: SaveButtonProps) {
  const { isSaved, toggle } = useSavedToggle(hotel);
  return (
    <Button
      variant={isSaved ? "here" : "primary"}
      icon="heart"
      iconFilled={isSaved}
      onPress={toggle}
      className={className}
    >
      {savedLabel(isSaved)}
    </Button>
  );
}

/** The same toggle as a quiet pill beside the page's links to its parts, where asking is the gold button. */
export function SaveChip({ hotel }: Pick<SaveButtonProps, "hotel">) {
  const { isSaved, toggle } = useSavedToggle(hotel);
  return (
    <FilterChip
      kind="filter"
      icon="heart"
      iconFilled={isSaved}
      label={savedLabel(isSaved)}
      selected={isSaved}
      onPress={toggle}
      testID="hotel-save"
    />
  );
}

export interface SaveHeartButtonProps {
  readonly hotel: HotelView;
  /** In a list, the spoken name says which hotel. */
  readonly namedLabel?: boolean;
}

/**
 * The same toggle as the heart over a picture: a dark circle, brown with a gold line and a filled heart once the hotel
 * is saved. On a result card (B12) pass
 * `namedLabel` so the accessible name carries the hotel, since the list repeats the control (WCAG 2.4.4).
 */
export function SaveHeartButton({ hotel, namedLabel = false }: SaveHeartButtonProps) {
  const { isSaved, toggle } = useSavedToggle(hotel);
  return (
    <Button
      variant={isSaved ? "here" : "night"}
      size="sm"
      icon="heart"
      iconFilled={isSaved}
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
  /** Their enquiry to this hotel, when there is one: the button opens it, so nobody asks twice. */
  readonly enquiryId?: string | null | undefined;
  /** `md` beside a second button, else 56 tall. */
  readonly size?: "md" | "lg" | undefined;
  readonly testID?: string | undefined;
  /** Fills its bar or card: `flex-1`, `self-stretch`. */
  readonly className?: string | undefined;
}

/**
 * The hotel page's one main action for an account that may ask: it opens an enquiry about this hotel
 * (CP-07), and AMPM's hotel team checks the dates. Once they have asked, it opens that enquiry.
 */
export function AskAboutDatesButton({
  hotel,
  label,
  enquiryId = null,
  size = "lg",
  className,
  testID = "hotel-ask",
}: AskAboutDatesButtonProps) {
  const link = usePageLink();
  return (
    <Button
      size={size}
      {...link(
        enquiryId
          ? { pathname: "/portal/requests/[id]", params: { id: enquiryId } }
          : `/portal/requests/new?hotelId=${hotel.id}`,
      )}
      className={className}
      testID={testID}
    >
      {enquiryId ? "Open your enquiry" : label}
    </Button>
  );
}

export interface CompareButtonProps {
  readonly hotel: HotelView;
  /** Only "Compare", beside a phone's main button. */
  readonly isShort?: boolean | undefined;
}

/**
 * "Compare with two saved": the saved hotels side by side (CP-06, the compare takes only saved ones), or the
 * list to pick from when there are too many. Only once this hotel is saved with another beside it.
 */
export function CompareButton({ hotel, isShort = false }: CompareButtonProps) {
  const link = usePageLink();
  const savedIds = useSavedHotelIds();
  const saved = useSavedHotels();
  const count = savedIds.ids.size;
  if (!savedIds.ids.has(hotel.id) || count < HOTEL_COMPARE_MIN) return null;
  const label =
    count > HOTEL_COMPARE_MAX
      ? "Compare saved hotels"
      : `Compare with ${countWord(count - 1)} saved`;
  return (
    <Button
      variant="secondary"
      size={isShort ? "lg" : "md"}
      className={isShort ? "px-4.5" : ""}
      {...link(compareHref(saved.items))}
      accessibilityLabel={label}
      testID="hotel-compare"
    >
      {isShort ? "Compare" : label}
    </Button>
  );
}

export interface RequestForHotelsButtonProps {
  readonly hotelIds: readonly string[];
  /** "Ask about all three". */
  readonly label: string;
  /** The page's one gold button (ACompare), across a phone's foot. */
  readonly isMain?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * Ask AMPM about several hotels at once (CP-06 → CP-07, W5 slice 5c): the hotels side by side open the
 * enquiry preselected, one enquiry each. Only for an account that may ask.
 */
export function RequestForHotelsButton({
  hotelIds,
  label,
  isMain = false,
  className,
  testID = "compare-request",
}: RequestForHotelsButtonProps) {
  const link = usePageLink();
  const { canRequest } = useHotelPagePermissions();
  if (!canRequest || hotelIds.length === 0) return null;
  const params = { hotelIds: hotelIds.join(",") };
  return (
    <Button
      variant={isMain ? "primary" : "secondary"}
      {...link({ pathname: "/portal/requests/new", params })}
      className={className}
      testID={testID}
    >
      {label}
    </Button>
  );
}

/**
 * No hotel yet (CP-03 → CP-07, W5 slice 5c): the request wizard opens on "help me choose" in this destination, which
 * becomes a chat with the Hotel team. On an ivory card, for an account that may ask.
 */
export function HelpMeChooseButton({ destinationId }: { readonly destinationId: string }) {
  const link = usePageLink();
  return (
    <Button
      size="lg"
      {...link({ pathname: "/portal/requests/new", params: { destinationId } })}
      fullWidth
      testID="destination-help-choose"
    >
      Ask AMPM
    </Button>
  );
}
