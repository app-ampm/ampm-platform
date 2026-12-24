import { useClientDesigns } from "@ampm/api-client";
import { Stack } from "@ampm/ui";

import { FamilyDesignCard } from "./family-design-card";

export interface FunctionDesignsProps {
  readonly projectId: string;
  readonly functionId: string;
}

/**
 * What AMPM designed for one function, on that function's own page (Portal-Function, App-Function); nothing until the
 * family was shown some, or when it can't be read: the Designs tab says why.
 *
 *   <FunctionDesigns projectId={wedding.id} functionId={fn.id} />
 */
export function FunctionDesigns({ projectId, functionId }: FunctionDesignsProps) {
  const { data } = useClientDesigns(projectId);
  const designs = data?.items.filter((design) => design.function?.id === functionId) ?? [];
  if (designs.length === 0) return null;
  return (
    <Stack gap={3.5} testID="function-designs">
      {designs.map((design) => (
        <FamilyDesignCard key={design.id} projectId={projectId} design={design} />
      ))}
    </Stack>
  );
}
