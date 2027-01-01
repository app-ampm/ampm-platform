import { hasSampleWedding, useMe } from "@ampm/api-client";
import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";

import { isNewest } from "@/features/shown-versions/shown-version.format";
import { useAsked, type Asked } from "@/features/shown-versions/use-asked";

export interface DesignAsked {
  /** What is asked of the reader about the version on the page, if anything is. */
  readonly asked: Asked | null;
  /** On the sample wedding of a demo nobody answers: it says what would stand here. */
  readonly isSample: boolean;
}

/**
 * Whether the version of a design on the page asks the reader for an answer, for its phone's page and its desk's.
 *
 *   const { asked, isSample } = useDesignAsked(projectId, design, version);
 */
export function useDesignAsked(
  projectId: string,
  design: ClientDesignDetail,
  version: ClientDesignVersion,
): DesignAsked {
  const hasSample = hasSampleWedding(useMe().data);
  const asked = useAsked(projectId, design, version);
  const isSample = hasSample && design.standing === "waiting" && isNewest(design, version);
  return { asked: hasSample ? null : asked, isSample };
}
