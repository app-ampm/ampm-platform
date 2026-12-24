import { useKeptText } from "@/lib/kept-state";

import type { FamilyWork } from "./family-works";
import { useFamilyWorks, type FamilyWorks } from "./use-family-works";

export interface ShownWork extends FamilyWorks {
  /** The one a phone shows: the one its chip was pressed for, else what needs them first. */
  readonly shown: FamilyWork | undefined;
  readonly show: (work: FamilyWork) => void;
}

/**
 * Which kind of work a phone's Vendors page is on, the same over its title and under it.
 *
 *   const { works, shown, show } = useShownWork(wedding.id);
 */
export function useShownWork(projectId: string): ShownWork {
  const [key, setKey] = useKeptText(`vendor-work-${projectId}`);
  const read = useFamilyWorks(projectId);
  const shown = read.works?.find((work) => work.key === key) ?? read.works?.[0];
  return { ...read, shown, show: (work) => setKey(work.key) };
}
