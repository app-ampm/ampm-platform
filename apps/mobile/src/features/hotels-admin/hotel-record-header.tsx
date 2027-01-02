import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useStaffAccess, useStaffHotel } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";
import { Button, ScreenHeader, SegmentedControl, Stack, StatusChip } from "@ampm/ui";

import { isHotelGone } from "./hotel-gone";
import {
  HOTEL_RECORD_PATHNAME,
  hotelRecordFacts,
  hotelRecordSection,
  visibleHotelRecordTabs,
  type HotelRecordSection,
} from "./hotel-record.format";
import { hotelStatusLabel, hotelStatusTone } from "./hotels-admin.format";
import { useHotelLinks } from "./use-hotel-links";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

export interface HotelRecordHeaderProps {
  readonly hotelId: string;
  /** The section this page shows; its tab is the selected one. */
  readonly section: HotelRecordSection;
  /** The hotel once it has loaded; until then the header names no hotel and offers no edit. */
  readonly hotel: HotelStaffDetail | undefined;
  /** A line of the page's own in place of where the hotel is and what it holds: the days its rates are for. */
  readonly line?: string | undefined;
  /** The page's own gold action (the photos' Add a photo). */
  readonly actions?: ReactNode;
}

/** Moves between the hotel's sections in place (replace, not push) and back to the hotels. */
function useRecordNavigation(hotelId: string, section: HotelRecordSection) {
  const router = useRouter();
  const links = useHotelLinks(hotelId);
  return {
    openSection: (value: string): void => {
      const next = hotelRecordSection(value);
      if (next && next !== section) links.section(next).onPress();
    },
    back: (): void => router.dismissTo("/hotels-admin"),
  };
}

/** The tabs the person's grants open, each with its page's address. */
function useRecordTabs(hotelId: string, section: HotelRecordSection) {
  return visibleHotelRecordTabs(useStaffAccess(), section).map((tab) => ({
    ...tab,
    href: { pathname: HOTEL_RECORD_PATHNAME[tab.value], params: { hotelId } },
  }));
}

/**
 * What a loaded hotel offers on every tab: the client's view of it (D-236), which its own page has on the ivory card
 * instead, and Edit for who may save it.
 */
function RecordActions({ hotelId, section }: Pick<HotelRecordHeaderProps, "hotelId" | "section">) {
  const { canEditHotel } = useHotelRecordPermissions();
  const { edit, preview } = useHotelLinks(hotelId);
  return (
    <>
      {section === "details" ? null : (
        <Button variant="link" size="sm" {...preview} testID="hotel-preview-as-client">
          See what clients see
        </Button>
      )}
      {canEditHotel ? (
        <Button variant="secondary" {...edit} testID="hotel-edit-profile">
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
 * The top of a staff hotel page (AHotelEdit), shared by its tabs: back to the hotels, the name with
 * where it is and what it holds, See what clients see and Edit, then the tabs the person's grants open
 * (D-164: Photos only for a reader of photos; none at all for who reads only About). A tab replaces the page rather than stacking it, so back
 * always returns to the hotels. Edit opens the hotel's form on a page of its own.
 *
 *   <Screen header={<HotelRecordHeader hotelId={id} section="rates" hotel={hotel.data} />}>…</Screen>
 */
export function HotelRecordHeader(props: HotelRecordHeaderProps) {
  const { hotelId, section, hotel, line, actions } = props;
  const navigation = useRecordNavigation(hotelId, section);
  const tabs = useRecordTabs(hotelId, section);
  // Nothing of a hotel that isn’t there can be opened or added to.
  const asked = useStaffHotel(hotelId);
  const isGone = !hotel && isHotelGone(asked);
  return (
    <Stack gap={4}>
      <ScreenHeader
        title={hotel?.name ?? "Hotel"}
        badge={hotel && hotel.status !== "active" ? <StatusBadge hotel={hotel} /> : undefined}
        subtitle={hotel ? (line ?? hotelRecordFacts(hotel)) : undefined}
        onBack={navigation.back}
        backLabel="Hotels"
        actions={
          // The page's own action keeps its place while the hotel loads, so a press on it is never lost.
          !isGone && (hotel || actions) ? (
            <>
              {hotel ? <RecordActions hotelId={hotelId} section={section} /> : null}
              {actions}
            </>
          ) : undefined
        }
      />
      {tabs.length > 1 && !isGone ? (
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
