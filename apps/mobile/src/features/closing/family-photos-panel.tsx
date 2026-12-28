import { useState } from "react";

import { useWeddingGallery } from "@ampm/api-client";
import { siteOf, type GalleryLink } from "@ampm/core";
import { Button, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useOpenGallery } from "@/features/after-wedding/use-open-gallery";

import { DropPhotosLink } from "./drop-photos-link";
import { PhotosLinkSheet } from "./photos-link-sheet";

const TITLE = "Their photos and film";

export interface FamilyPhotosPanelProps {
  readonly projectId: string;
  /** Only while the wedding is being closed. */
  readonly canSet: boolean;
  /** Once it is closed: a link that doesn't belong there can still go. */
  readonly canDrop: boolean;
}

function LinkWords({ gallery, canSet }: Pick<FamilyPhotosPanelProps, "canSet"> & Shown) {
  const open = useOpenGallery();
  if (!gallery) {
    const next = canSet ? " Put in the link the photographer gave you." : "";
    return <Text tone="muted">{`The family has no link to them here.${next}`}</Text>;
  }
  return (
    <Stack gap={1.5}>
      <Text weight="bold">{siteOf(gallery.url)}</Text>
      <Text tone="muted">{gallery.note ?? "The family sees it on their home, with no note."}</Text>
      <Button
        variant="link"
        size="sm"
        className="self-start"
        onPress={() => open(gallery.url)}
        testID="closing-photos-open"
      >
        Open it, to check
      </Button>
    </Stack>
  );
}

interface Shown {
  readonly gallery: GalleryLink | null;
}

/**
 * The link to a wedding's photos, as its family has it on their home (D-428): AMPM stores none of them.
 *
 *   <FamilyPhotosPanel projectId={wedding.id} canSet={family.canSetPhotos} canDrop={family.canDropPhotos} />
 */
export function FamilyPhotosPanel({ projectId, canSet, canDrop }: FamilyPhotosPanelProps) {
  const [isOpen, setOpen] = useState(false);
  const { data, isError, error, refetch } = useWeddingGallery(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-36 w-full rounded-xl md:rounded-3xl" />;
  const { gallery } = data;
  const edit = canSet ? (
    <Button size="sm" variant="secondary" onPress={() => setOpen(true)} testID="closing-photos-set">
      {gallery ? "Change" : "Put in the link"}
    </Button>
  ) : undefined;
  const drop = canDrop && gallery ? <DropPhotosLink projectId={projectId} /> : undefined;
  return (
    <Panel title={TITLE} trailing={edit ?? drop} testID="closing-photos">
      <LinkWords gallery={gallery} canSet={canSet} />
      <PhotosLinkSheet {...{ projectId, gallery, isOpen }} onClose={() => setOpen(false)} />
    </Panel>
  );
}
