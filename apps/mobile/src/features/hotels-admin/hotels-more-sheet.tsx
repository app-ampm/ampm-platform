import type { Href } from "expo-router";

import {
  useHotelInfoRequestsToReview,
  useStaffAccess,
  type HotelInfoRequestsToReview,
} from "@ampm/api-client";
import { Icon, ListItem, Sheet, type IconName, type PageLink, type PressTarget } from "@ampm/ui";

import { useIsNewLook } from "@/navigation/use-is-new-look";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { formsToRead } from "./hotels-list.format";
import { useClientInterestPermissions } from "./use-client-interest-permissions";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/** One thing to do or page to open from the sheet. */
interface MoreItem extends PressTarget {
  readonly testID: string;
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
}

export interface HotelsMoreSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onDemoHotels: () => void;
  /** Both undefined for a role that may not send hotels a form. */
  readonly onInvite: (() => void) | undefined;
  readonly onRequestUpdates: (() => void) | undefined;
}

/** Bringing many hotels in at once; a desktop's header has its own Import button, any table's in the new look. */
const importItem = (linkTo: (href: Href) => PageLink): MoreItem => ({
  testID: "hotel-import-link",
  icon: "upload",
  title: "Import a spreadsheet",
  detail: "Add many hotels, or their rates, at once",
  ...linkTo("/hotels-admin/import"),
});

/** The pages of the hotels area the reader may open, as the menu lists them. */
function usePageItems(
  linkTo: (href: Href) => PageLink,
  toReview: HotelInfoRequestsToReview | undefined,
): (MoreItem | null)[] {
  const { canRead: canReadForms } = useInfoRequestPermissions();
  const { canReadSavedHotels } = useClientInterestPermissions();
  const canCheck = useStaffAccess().can("hotels.verifications.create");
  const { canImport } = useHotelRecordPermissions();
  const { isDesktop, isWide } = useWindowClass();
  // The team's new menu lists the pages itself, beside or over this one.
  if (useIsNewLook()) return [isWide || !canImport ? null : importItem(linkTo)];
  return [
    isDesktop || !canImport ? null : importItem(linkTo),
    canReadForms
      ? {
          testID: "hotel-requests-link",
          icon: "inbox",
          title: "Hotel forms",
          detail: formsToRead(toReview) ?? "What hotels sent us about themselves",
          ...linkTo("/hotels-admin/requests"),
        }
      : null,
    canCheck
      ? {
          testID: "hotel-verification-queue-link",
          icon: "check-circle",
          title: "Rates to check",
          detail: "And rooms, venues and photos due for a check",
          ...linkTo("/hotels-admin/verifications"),
        }
      : null,
    {
      testID: "hotel-destinations-link",
      icon: "map-pin",
      title: "Destinations",
      detail: "The places we have hotels in",
      ...linkTo("/hotels-admin/destinations"),
    },
    canReadSavedHotels
      ? {
          testID: "hotels-saved-by-clients-link",
          icon: "heart",
          title: "Saved by clients",
          detail: "The hotels our clients like",
          ...linkTo("/leads/saved-hotels"),
        }
      : null,
  ];
}

/** What a role may do from here beside adding a hotel. */
function taskItems({
  onInvite,
  onRequestUpdates,
  onDemoHotels,
}: Pick<
  HotelsMoreSheetProps,
  "onInvite" | "onRequestUpdates" | "onDemoHotels"
>): (MoreItem | null)[] {
  return [
    onInvite
      ? {
          testID: "hotel-invite",
          icon: "send",
          title: "Send a new hotel a form",
          detail: "A private link, and the hotel fills in its own details",
          onPress: onInvite,
        }
      : null,
    onRequestUpdates
      ? {
          testID: "hotel-request-updates",
          icon: "refresh",
          title: "Ask hotels for updates",
          detail: "One link each, for many hotels at once",
          onPress: onRequestUpdates,
        }
      : null,
    {
      testID: "hotel-demo-link",
      icon: "sparkles",
      title: "Demo hotels",
      detail: "The hotels someone sees in a demo",
      onPress: onDemoHotels,
    },
  ];
}

/**
 * The rest of what the hotels page offers, behind its More button: sending hotels a form, the demo set,
 * and the area's other pages, each only for a role that may use it.
 *
 *   <HotelsMoreSheet open={open} onClose={close} onDemoHotels={openDemo} onInvite={invite}
 *     onRequestUpdates={ask} />
 */
export function HotelsMoreSheet({ open, onClose, ...actions }: HotelsMoreSheetProps) {
  const { canRead } = useInfoRequestPermissions();
  const toReview = useHotelInfoRequestsToReview({ enabled: canRead });
  const pages = usePageItems(usePageLink(), toReview.data);
  const items = [...taskItems(actions), ...pages].filter((item) => item !== null);
  return (
    <Sheet open={open} onClose={onClose} title="More for hotels" testID="hotels-more-sheet">
      {items.map((item, index) => (
        <ListItem
          key={item.testID}
          tone="plain"
          leading={<Icon name={item.icon} tone="muted" />}
          title={item.title}
          subtitle={item.detail}
          showChevron
          href={item.href}
          onPress={() => {
            onClose();
            item.onPress();
          }}
          className={index === 0 ? "border-t-0" : undefined}
          testID={item.testID}
        />
      ))}
    </Sheet>
  );
}
