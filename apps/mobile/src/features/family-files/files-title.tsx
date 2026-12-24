import { useClientWedding } from "@ampm/api-client";
import { ScreenHeader } from "@ampm/ui";

import { whoOpens } from "./family-files.format";

/**
 * Over a family's files: whose they are, and who can open them. A sample wedding has no family, so it says nothing.
 *
 *   <FilesTitle projectId={wedding.id} />
 */
export function FilesTitle({ projectId }: { readonly projectId: string }) {
  const family = useClientWedding(projectId).data?.family ?? [];
  return (
    <ScreenHeader
      size="display"
      title="Your files"
      subtitle={family.length > 0 ? whoOpens(family) : undefined}
    />
  );
}
