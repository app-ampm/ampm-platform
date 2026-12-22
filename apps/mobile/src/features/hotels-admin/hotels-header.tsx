import { useHotelInfoRequestsToReview, useStaffDestinations } from "@ampm/api-client";
import { Button, Row, ScreenHeader, Stack, type PageLink } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { hotelsSubtitle, hotelsTitle } from "./hotels-list.format";

export interface HotelsHeaderProps {
  readonly onSearch: (words: string) => void;
  /** The page a hotel is added on. */
  readonly create: PageLink;
  /** Opens the sheet with the rest: hotel forms, the demo set, the area's other pages. */
  readonly onMore: () => void;
}

const SEARCH_LABEL = "Search hotels";

function MoreButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button
      variant="night"
      icon="more"
      accessibilityLabel="More for hotels"
      onPress={onPress}
      testID="hotels-more"
    />
  );
}

function ImportButton() {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      icon="upload"
      {...link("/hotels-admin/import")}
      testID="hotel-import-link"
    >
      Import a spreadsheet
    </Button>
  );
}

/** A narrow page: the title beside Add, then the search with the rest under it. */
function NarrowHeader({ title, subtitle, ...props }: HeaderTextProps & HotelsHeaderProps) {
  return (
    <Stack gap={3}>
      <ScreenHeader
        title={title}
        subtitle={subtitle}
        trailing={
          <Button
            variant="primary"
            icon="plus"
            accessibilityLabel="Add hotel"
            {...props.create}
            testID="hotel-new"
          />
        }
      />
      <Row gap={2.5}>
        <SearchField
          label={SEARCH_LABEL}
          onSearch={props.onSearch}
          className="flex-1"
          testID="hotels-search"
        />
        <MoreButton onPress={props.onMore} />
      </Row>
    </Stack>
  );
}

interface HeaderTextProps {
  readonly title: string;
  readonly subtitle: string | undefined;
}

/**
 * The hotels page's header (Admin-Hotels): how many hotels there are and in how many places, the search,
 * Import a spreadsheet, the one gold Add hotel, and More for the rest (Import too, below a desktop).
 *
 *   <HotelsHeader onSearch={setWords} create={newHotel} onMore={openMore} />
 */
export function HotelsHeader(props: HotelsHeaderProps) {
  const { isDesktop } = useWindowClass();
  const destinations = useStaffDestinations();
  const { canRead } = useInfoRequestPermissions();
  const toReview = useHotelInfoRequestsToReview({ enabled: canRead });
  const title = hotelsTitle(destinations.data);
  const subtitle = hotelsSubtitle(destinations.data, toReview.data);
  if (!isDesktop) return <NarrowHeader title={title} subtitle={subtitle} {...props} />;
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      actions={
        <>
          <SearchField
            label={SEARCH_LABEL}
            onSearch={props.onSearch}
            className="w-56 xl:w-64"
            testID="hotels-search"
          />
          <ImportButton />
          <Button icon="plus" {...props.create} testID="hotel-new">
            Add hotel
          </Button>
          <MoreButton onPress={props.onMore} />
        </>
      }
    />
  );
}
