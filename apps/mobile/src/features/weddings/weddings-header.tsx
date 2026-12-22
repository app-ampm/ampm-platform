import { useMe } from "@ampm/api-client";
import type { WeddingProjectCounts } from "@ampm/core";
import { Button, FilterChip, Row, ScreenHeader, ScrollRow, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { weddingsTitle } from "./weddings.format";
import { weddingsViews, type WeddingsView } from "./weddings-views";

const SEARCH_LABEL = "Name, place or code";

export interface WeddingsHeaderProps {
  readonly counts: WeddingProjectCounts | undefined;
  readonly view: WeddingsView;
  readonly onView: (view: WeddingsView) => void;
  readonly onSearch: (words: string) => void;
}

function NewWeddingButton({ isWide }: { readonly isWide: boolean }) {
  const link = usePageLink();
  return (
    <Button
      size={isWide ? "md" : "sm"}
      icon="plus"
      {...link("/weddings/new")}
      accessibilityLabel="New wedding"
      testID="weddings-new"
    >
      {isWide ? "New wedding" : undefined}
    </Button>
  );
}

function ViewChips({ counts, view, onView }: Omit<WeddingsHeaderProps, "onSearch">) {
  const { reachesAll } = useWeddingPermissions();
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which weddings"
      testID="weddings-views"
    >
      {weddingsViews(reachesAll).map((option) => (
        <FilterChip
          key={option.view}
          label={option.label}
          count={counts?.[option.view]}
          selected={view === option.view}
          onPress={() => onView(option.view)}
          testID={`weddings-view-${option.view}`}
        />
      ))}
    </ScrollRow>
  );
}

/**
 * The weddings' header (Admin-Weddings, Team-Weddings): how many there are, a search, the way to a new one
 * for a role that makes them, and chips for what is coming up, what is this person's, closing and done.
 *
 *   <WeddingsHeader counts={counts} view={view} onView={setView} onSearch={setWords} />
 */
export function WeddingsHeader({ onSearch, ...views }: WeddingsHeaderProps) {
  const { isWide } = useWindowClass();
  const isMeKnown = useMe().data !== undefined;
  const { isOff, reachesAll, canCreate } = useWeddingPermissions();
  if (isOff) return <ScreenHeader title="Weddings" />;
  const search = (className: string) => (
    <SearchField
      label={SEARCH_LABEL}
      onSearch={onSearch}
      className={className}
      testID="weddings-search"
    />
  );
  const create = canCreate ? <NewWeddingButton isWide={isWide} /> : null;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title={isMeKnown && !reachesAll ? "My weddings" : weddingsTitle(views.counts)}
        subtitle="The nearest comes first"
        trailing={isWide ? undefined : create}
        actions={
          isWide ? (
            <Row gap={3}>
              {search("w-56 xl:w-80")}
              {create}
            </Row>
          ) : undefined
        }
      />
      {isWide ? null : search("w-full")}
      <ViewChips {...views} />
    </Stack>
  );
}
