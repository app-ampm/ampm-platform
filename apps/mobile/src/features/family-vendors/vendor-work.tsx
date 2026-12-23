import { useClientVendorWork } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhotoGrid } from "@/components/photo-grid";
import { VideoList } from "@/components/video-list";

export interface VendorWorkProps {
  readonly projectId: string;
  readonly optionId: string;
  /** Whose work it is, for the words read out over a picture without its own. */
  readonly name: string;
}

/**
 * The pictures and film of a vendor's work that the family may see; nothing while there are none (CP-27).
 *
 *   <VendorWork projectId={wedding.id} optionId={option.id} name={option.vendor.name} />
 */
export function VendorWork({ projectId, optionId, name }: VendorWorkProps) {
  const work = useClientVendorWork(projectId, optionId);
  if (work.isPending)
    return <Skeleton className="h-48 w-full rounded-3xl" testID="vendor-work-loading" />;
  if (!work.data)
    return (
      <SectionError title="Their work" error={work.error} onRetry={() => void work.refetch()} />
    );
  const { gallery, videos } = work.data;
  if (gallery.length === 0 && videos.length === 0) return null;
  return (
    <Panel title="Their work" testID="vendor-work">
      {gallery.length > 0 ? <PhotoGrid images={gallery} fallbackAlt={`Work by ${name}`} /> : null}
      {videos.length > 0 ? <VideoList videos={videos} fallbackLabel={`A film by ${name}`} /> : null}
    </Panel>
  );
}
