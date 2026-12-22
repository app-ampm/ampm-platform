import { View } from "react-native";

import { useClientSavedHotels, type CursorListResult } from "@ampm/api-client";
import type { SavedHotelStaffView } from "@ampm/core";
import {
  Icon,
  ListItem,
  LoadMore,
  SectionError,
  Skeleton,
  StatusChip,
  Text,
  type PageLink,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import {
  savedHotelDay,
  savedHotelNote,
  savedHotelPlace,
  savedHotelStatusChip,
  savedHotelSummary,
  savedHotelsCount,
} from "./saved-hotels.format";

/**
 * One hotel the client saved: its name, where it is with their note, and the day; a chip when the
 * catalogue no longer shows it to clients. Opens the hotel's page in the staff catalogue.
 */
function AccountSavedHotelRow({
  item,
  isFirst,
  ...link
}: PageLink & {
  readonly item: SavedHotelStaffView;
  readonly isFirst: boolean;
}) {
  const chip = savedHotelStatusChip(item.hotel);
  return (
    <ListItem
      tone="plain"
      leading={<Icon name="heart" tone="muted" />}
      title={item.hotel.name}
      subtitle={`${savedHotelPlace(item.hotel)}, saved ${savedHotelDay(item.savedAt)}`}
      meta={savedHotelNote(item.note) ?? undefined}
      trailing={chip ? <StatusChip label={chip.label} tone={chip.tone} size="sm" /> : undefined}
      showChevron
      {...link}
      accessibilityLabel={savedHotelSummary(item)}
      className={isFirst ? "border-t-0" : undefined}
      testID={`account-saved-hotel-${item.id}`}
    />
  );
}

/** The loaded saves, newest first, with a button that loads the rest of the list. */
function SavedHotelList({
  saved,
  linkTo,
}: {
  readonly saved: CursorListResult<SavedHotelStaffView>;
  readonly linkTo: (hotelId: string) => PageLink;
}) {
  return (
    <View>
      {saved.items.map((item, index) => (
        <AccountSavedHotelRow
          key={item.id}
          item={item}
          isFirst={index === 0}
          {...linkTo(item.hotel.id)}
        />
      ))}
      <LoadMore
        hasMore={saved.hasMore}
        loading={saved.isLoadingMore}
        failed={saved.loadMoreError}
        onLoadMore={saved.loadMore}
        testID="account-saved-hotels-load-more"
      />
    </View>
  );
}

export interface AccountSavedHotelsProps {
  readonly accountId: string;
  /** Whether the reader may see clients' saved hotels (`hotels.saved_hotels.read`); no request otherwise. */
  readonly canRead: boolean;
}

/**
 * The hotels the client saved (Admin-Account's "Hotels"), newest first: what they are interested in
 * before they ask for help with any. Read-only; the client alone changes the list. Hidden for a role
 * without the grant; a refused load hides it too (SectionError), a failed one retries.
 *
 *   <AccountSavedHotels accountId={id} canRead={permissions.canReadSavedHotels} />
 */
export function AccountSavedHotels({ accountId, canRead }: AccountSavedHotelsProps) {
  const link = usePageLink();
  const saved = useClientSavedHotels({ accountId }, { enabled: canRead });
  if (!canRead) return null;
  if (saved.isError) {
    return <SectionError title="Saved hotels" error={saved.error} onRetry={saved.refetch} />;
  }
  const linkTo = (hotelId: string): PageLink =>
    link({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } });
  const isEmpty = !saved.isPending && saved.items.length === 0;
  return (
    <Panel
      title="Saved hotels"
      trailing={
        saved.isPending || isEmpty ? undefined : (
          <Text weight="bold" tone="muted">
            {savedHotelsCount(saved.items.length, saved.hasMore)}
          </Text>
        )
      }
      testID="account-saved-hotels"
    >
      {saved.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {isEmpty ? <Text tone="muted">None yet. A hotel shows here when they save it.</Text> : null}
      {saved.items.length > 0 ? <SavedHotelList saved={saved} linkTo={linkTo} /> : null}
    </Panel>
  );
}
