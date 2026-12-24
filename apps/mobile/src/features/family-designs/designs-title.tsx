import { useClientDesigns } from "@ampm/api-client";
import { ScreenHeader } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { DESIGNS_LINE, designsHeadline } from "./family-designs.format";

/**
 * Over the family's designs: how many wait for them, and how many are settled.
 *
 *   <DesignsTitle projectId={wedding.id} />
 */
export function DesignsTitle({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const items = useClientDesigns(projectId).data?.items ?? [];
  return (
    <ScreenHeader
      size="display"
      title={designsHeadline(items)}
      subtitle={isWide && items.length > 0 ? DESIGNS_LINE : undefined}
    />
  );
}
