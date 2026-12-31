import { useClientDesigns } from "@ampm/api-client";
import { ScreenHeader } from "@ampm/ui";

import { designsLine } from "./family-designs.format";

/**
 * Over the family's designs (ADesigns): how many wait for them, and how many are settled.
 *
 *   <DesignsTitle projectId={wedding.id} />
 */
export function DesignsTitle({ projectId }: { readonly projectId: string }) {
  const items = useClientDesigns(projectId).data?.items ?? [];
  return <ScreenHeader size="display" title="Designs" subtitle={designsLine(items)} />;
}
