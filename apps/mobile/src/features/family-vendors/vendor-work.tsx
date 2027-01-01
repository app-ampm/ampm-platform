import { useClientVendorWork } from "@ampm/api-client";
import { Section, SectionError, Skeleton } from "@ampm/ui";

import { PhotoGrid } from "@/components/photo-grid";
import { VideoList } from "@/components/video-list";

export interface VendorWorkProps {
  readonly projectId: string;
  readonly optionId: string;
  /** Whose work it is, for the words read out over a picture without its own. */
  readonly name: string;
  /** Their first picture is at the top of the page already. */
  readonly isFirstShown: boolean;
}

/**
 * The pictures and film of a vendor's work that the family may see; nothing while there are none (CP-27).
 *
 *   <VendorWork projectId={wedding.id} optionId={option.id} name={option.vendor.name} isFirstShown />
 */
export function VendorWork({ projectId, optionId, name, isFirstShown }: VendorWorkProps) {
  const work = useClientVendorWork(projectId, optionId);
  if (work.isPending)
    return <Skeleton className="h-48 w-full rounded-md" testID="vendor-work-loading" />;
  if (!work.data)
    return (
      <SectionError title="Their work" error={work.error} onRetry={() => void work.refetch()} />
    );
  const { videos } = work.data;
  const gallery = isFirstShown ? work.data.gallery.slice(1) : work.data.gallery;
  if (gallery.length === 0 && videos.length === 0) return null;
  return (
    <Section title="Their work" testID="vendor-work">
      {gallery.length > 0 ? <PhotoGrid images={gallery} fallbackAlt={`Work by ${name}`} /> : null}
      {videos.length > 0 ? <VideoList videos={videos} fallbackLabel={`A film by ${name}`} /> : null}
    </Section>
  );
}
