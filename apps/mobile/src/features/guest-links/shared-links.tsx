import { useGuestLinks } from "@ampm/api-client";
import { SectionError } from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";

import { SHARED_PLACES } from "./guest-links.format";
import { MakeSharedLink } from "./link-actions";
import { LinksTable } from "./links-table";

/**
 * The links more than one household answers from (TW-54, ALinks): for everybody, for the bride's side and for the
 * groom's. A guest who opens one says who they are before anything of a household shows.
 *
 *   <SharedLinks projectId={projectId} />
 */
export function SharedLinks({ projectId }: { readonly projectId: string }) {
  // Asked apart, so that those stopped before never push the one in use off the page.
  const open = useGuestLinks(projectId, { kind: "shared", state: "open" });
  const expired = useGuestLinks(projectId, { kind: "shared", state: "expired" });
  if (open.isPending || expired.isPending) return <TableLoading testID="shared-loading" />;
  const failed = [open, expired].find((links) => links.isError);
  if (failed) {
    return <SectionError title="Shared links" error={failed.error} onRetry={failed.refetch} />;
  }
  const links = [...open.items, ...expired.items];
  const lines = SHARED_PLACES.map((place) => ({
    key: place.key,
    title: place.title,
    link: links.find(({ side }) => side === place.side) ?? null,
    make: <MakeSharedLink projectId={projectId} place={place} />,
    testID: `shared-${place.key}`,
  }));
  return <LinksTable projectId={projectId} heading="For" lines={lines} testID="shared-links" />;
}
