import { useState } from "react";

import { useChangeGuestLink, useGuestLinks } from "@ampm/api-client";
import type { GuestLink } from "@ampm/core";
import { Button, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { linkChip, openedWords, SHARED_PLACES, type SharedPlace } from "./guest-links.format";
import { LinkRow } from "./link-row";
import { LinkSheet } from "./link-sheet";

interface PlaceProps {
  readonly projectId: string;
  readonly place: SharedPlace;
}

function MakeButton({ projectId, place }: PlaceProps) {
  const make = useChangeGuestLink(projectId);
  const change = useSheetChange(() => undefined);
  const { side, title } = place;
  const press = (): void => {
    if (make.isPending) return;
    const link = side ? ({ scope: "side", side } as const) : ({ scope: "wedding" } as const);
    change(make, { what: "make", link }, () => ({ title: "The link is ready", tone: "success" }));
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="share"
      loading={make.isPending}
      onPress={press}
      accessibilityLabel={`Make a link for ${title}`}
      testID={`shared-make-${place.key}`}
    >
      Make one
    </Button>
  );
}

interface PlaceRowProps extends PlaceProps {
  readonly link: GuestLink | undefined;
  readonly onOpen: (id: string) => void;
}

function PlaceRow({ projectId, place, link, onOpen }: PlaceRowProps) {
  const { links } = useGuestPermissions();
  const now = new Date();
  const { title, key } = place;
  if (!link) {
    return (
      <LinkRow
        title={title}
        line="No link yet"
        spoken={title}
        end={links.canMake ? <MakeButton projectId={projectId} place={place} /> : null}
        testID={`shared-${key}`}
      />
    );
  }
  const line = openedWords(link, now);
  const chip = linkChip(link, now);
  return (
    <LinkRow
      title={title}
      line={line}
      spoken={[title, line, chip.label].join(". ")}
      end={<StatusChip {...chip} size="sm" />}
      onPress={() => onOpen(link.id)}
      testID={`shared-${key}`}
    />
  );
}

/**
 * The links more than one household answers from (TW-54): for everybody, for the bride's side and for the groom's. A
 * guest who opens one says who they are before anything of a household shows.
 *
 *   <SharedLinks projectId={projectId} />
 */
export function SharedLinks({ projectId }: { readonly projectId: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // Asked apart, so that those stopped before never push the one in use off the page.
  const open = useGuestLinks(projectId, { kind: "shared", state: "open" });
  const expired = useGuestLinks(projectId, { kind: "shared", state: "expired" });
  if (open.isPending || expired.isPending) {
    return <Skeleton className="h-56 w-full rounded-3xl" testID="shared-loading" />;
  }
  const failed = [open, expired].find((links) => links.isError);
  if (failed) {
    return <SectionError title="Shared links" error={failed.error} onRetry={failed.refetch} />;
  }
  const links = [...open.items, ...expired.items];
  return (
    <Panel title="Shared links" testID="shared-links">
      <Stack gap={3}>
        <Text tone="muted">
          For a family group or a printed card. Whoever opens one says who they are first.
        </Text>
        <RowList>
          {SHARED_PLACES.map((place) => (
            <PlaceRow
              key={place.key}
              projectId={projectId}
              place={place}
              link={links.find(({ side }) => side === place.side)}
              onOpen={setOpenId}
            />
          ))}
        </RowList>
      </Stack>
      <LinkSheet
        projectId={projectId}
        link={links.find(({ id }) => id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </Panel>
  );
}
