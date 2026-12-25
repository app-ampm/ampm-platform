import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { Button, ScreenHeader, SegmentedControl, Stack, StatusChip, type PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import {
  HOTEL_RECORD_PATHNAME,
  hotelRecordFacts,
  hotelRecordSection,
  visibleHotelRecordTabs,
  type HotelRecordSection,
} from "./hotel-record.format";
import { hotelStatusLabel, hotelStatusTone } from "./hotels-admin.format";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

export interface HotelRecordHeaderProps {
  readonly hotelId: string;
  /** The section this page shows; its tab is the selected one. */
  readonly section: HotelRecordSection;
  /** The hotel once it has loaded; until then the header names no hotel and offers no edit. */
  readonly hotel: HotelStaffDetail | undefined;
  /** The page's own gold action (the photos' Add a photo); Edit then steps back to an outline. */
  readonly actions?: ReactNode;
}

/** Moves between the hotel's sections in place (replace, not push) and back to the hotels. */
function useRecordNavigation(hotelId: string, section: HotelRecordSection) {
  const router = useRouter();
  const link = usePageLink();
  const form = { pathname: "/hotels-admin/[hotelId]/edit", params: { hotelId } } as const;
  return {
    openSection: (value: string): void => {
      const next = hotelRecordSection(value);
      if (next && next !== section) {
        router.replace({ pathname: HOTEL_RECORD_PATHNAME[next], params: { hotelId } });
      }
    },
    back: (): void => router.dismissTo("/hotels-admin"),
    preview: link({ pathname: "/hotels-admin/[hotelId]/preview", params: { hotelId } }),
    // One form for each hotel: in a browser, one left half filled under other pages comes back with its words.
    edit: { href: form, onPress: () => router.navigate(form, { dangerouslySingular: true }) },
  };
}

/** The tabs the person's grants open, each with its page's address. */
function useRecordTabs(hotelId: string, section: HotelRecordSection) {
  return visibleHotelRecordTabs(useStaffAccess(), section).map((tab) => ({
    ...tab,
    href: { pathname: HOTEL_RECORD_PATHNAME[tab.value], params: { hotelId } },
  }));
}

interface RecordActionsProps {
  readonly edit: PageLink;
  readonly preview: PageLink;
  /** Whether the page has a gold action of its own. */
  readonly isEditQuiet: boolean;
}

/** What a loaded hotel offers on every tab: the client's view of it (D-236), and Edit for who may save it. */
function RecordActions({ edit, preview, isEditQuiet }: RecordActionsProps) {
  const { canEditHotel } = useHotelRecordPermissions();
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon="eye"
        {...preview}
        testID="hotel-preview-as-client"
      >
        See what clients see
      </Button>
      {canEditHotel ? (
        <Button
          variant={isEditQuiet ? "secondary" : "primary"}
          size="sm"
          icon="edit"
          {...edit}
          testID="hotel-edit-profile"
        >
          Edit
        </Button>
      ) : null}
    </>
  );
}

/** Draft or Inactive after the name; an active hotel needs no chip. */
function StatusBadge({ hotel }: { readonly hotel: HotelStaffDetail }) {
  if (hotel.status === "active") return null;
  return (
    <StatusChip
      label={hotelStatusLabel(hotel.status)}
      tone={hotelStatusTone(hotel.status)}
      testID="hotel-status"
    />
  );
}

/**
 * The top of a staff hotel page (Admin-Hotel), shared by its tabs: back to the hotels, the name with
 * where it is and what it holds, See what clients see and Edit, then the tabs the person's grants open
 * (D-164: Photos only for a reader of photos; none at all for who reads only About). A tab replaces the page rather than stacking it, so back
 * always returns to the hotels. Edit opens the hotel's form on a page of its own.
 *
 *   <Screen header={<HotelRecordHeader hotelId={id} section="rates" hotel={hotel.data} />}>…</Screen>
 */
export function HotelRecordHeader({ hotelId, section, hotel, actions }: HotelRecordHeaderProps) {
  const navigation = useRecordNavigation(hotelId, section);
  const tabs = useRecordTabs(hotelId, section);
  const recordActions = hotel ? (
    <RecordActions
      edit={navigation.edit}
      preview={navigation.preview}
      isEditQuiet={Boolean(actions)}
    />
  ) : null;
  return (
    <Stack gap={4}>
      <ScreenHeader
        title={hotel?.name ?? "Hotel"}
        badge={hotel && hotel.status !== "active" ? <StatusBadge hotel={hotel} /> : undefined}
        subtitle={hotel ? hotelRecordFacts(hotel) : undefined}
        onBack={navigation.back}
        backLabel="Back to hotels"
        actions={
          recordActions || actions ? (
            <>
              {recordActions}
              {actions}
            </>
          ) : undefined
        }
      />
      {tabs.length > 1 ? (
        <SegmentedControl
          variant="tabs"
          scrollable
          accessibilityLabel="Hotel sections"
          options={tabs}
          value={section}
          onChange={navigation.openSection}
          testID="hotel-record-tabs"
        />
      ) : null}
    </Stack>
  );
}
