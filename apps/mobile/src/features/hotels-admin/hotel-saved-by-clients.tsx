import { useClientSavedHotels, type CursorListResult } from "@ampm/api-client";
import type { SavedHotelStaffView } from "@ampm/core";
import { ListItem, LoadMore, Section, SectionError, Skeleton, Text, type PageLink } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import {
  savedByClientSummary,
  savedByClientsHeading,
  savedHotelDay,
  savedHotelNote,
} from "../accounts/saved-hotels.format";

/** The loaded savers, newest save first, with a footer that loads the rest. */
function SaverList({
  saved,
  linkTo,
}: {
  readonly saved: CursorListResult<SavedHotelStaffView>;
  readonly linkTo: ((accountId: string) => PageLink) | undefined;
}) {
  return (
    <>
      <RowList>
        {saved.items.map((item) => (
          <ListItem
            key={item.id}
            tone="plain"
            title={item.account.name}
            subtitle={savedHotelNote(item.note) ?? undefined}
            meta={savedHotelDay(item.savedAt)}
            showChevron={linkTo !== undefined}
            {...linkTo?.(item.account.id)}
            accessibilityLabel={savedByClientSummary(item)}
            testID={`hotel-saver-${item.id}`}
          />
        ))}
      </RowList>
      <LoadMore
        hasMore={saved.hasMore}
        loading={saved.isLoadingMore}
        failed={saved.loadMoreError}
        onLoadMore={saved.loadMore}
        testID="hotel-savers-load-more"
      />
    </>
  );
}

export interface HotelSavedByClientsProps {
  readonly hotelId: string;
  /** Whether the reader may see clients' saved hotels (`hotels.saved_hotels.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether a row opens the client's hub (`crm.accounts.read`); the rows are plain text otherwise. */
  readonly canOpenClient: boolean;
}

/**
 * The clients who saved this hotel while exploring on their discovery subscription, newest first: how
 * much interest the hotel draws and from whom, with each client's note. A row opens the client's hub,
 * where their whole list sits beside their enquiries. Read-only; the clients alone change their lists.
 * Hidden for a role without the grant; a refused load hides it too (SectionError), a failed one retries.
 *
 *   <HotelSavedByClients hotelId={hotelId} canRead={canReadSavedHotels} canOpenClient={canOpenClient} />
 */
export function HotelSavedByClients({ hotelId, canRead, canOpenClient }: HotelSavedByClientsProps) {
  const link = usePageLink();
  const saved = useClientSavedHotels({ hotelId }, { enabled: canRead });
  if (!canRead) return null;
  if (saved.isError) {
    return <SectionError title="Saved by clients" error={saved.error} onRetry={saved.refetch} />;
  }
  const linkTo = (accountId: string): PageLink =>
    link({ pathname: "/leads/accounts/[accountId]", params: { accountId } });
  return (
    <Section
      title={
        saved.isPending
          ? "Saved by clients"
          : savedByClientsHeading(saved.items.length, saved.hasMore)
      }
      testID="hotel-saved-by-clients"
    >
      {saved.isPending ? (
        <Skeleton className="h-17 w-full rounded-md" />
      ) : saved.items.length === 0 ? (
        <Text tone="muted">Clients who save this hotel show here, newest first.</Text>
      ) : (
        <SaverList saved={saved} linkTo={canOpenClient ? linkTo : undefined} />
      )}
    </Section>
  );
}
