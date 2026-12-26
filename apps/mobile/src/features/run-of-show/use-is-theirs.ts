import { useMe } from "@ampm/api-client";
import type { SentCue } from "@ampm/core";

/**
 * Whether the reader is the one who calls a moment.
 *
 *   const isTheirs = useIsTheirs();
 *   isTheirs(cue) && <Text>You call it</Text>;
 */
export function useIsTheirs(): (cue: Pick<SentCue, "caller">) => boolean {
  const userId = useMe().data?.principal.userId;
  return ({ caller }) => caller?.userId !== undefined && caller?.userId === userId;
}
