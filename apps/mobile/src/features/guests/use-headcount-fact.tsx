import { useGuestHeadcount } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";
import { usePageLink } from "@/navigation/use-page-link";

import { headcountHref, repliesWords } from "./headcount.format";
import { useGuestPermissions } from "./use-guest-permissions";

/**
 * How many come to a wedding, as one line among its facts, with the way to the headcount: the same numbers as there.
 * Null for whoever may not read it, while the guest list is off, and until somebody is asked to a function.
 *
 *   const headcount = useHeadcountFact(wedding.id);
 *   <FactRows items={[...facts, ...(headcount ? [headcount] : [])]} />
 */
export function useHeadcountFact(projectId: string): FactRow | null {
  const link = usePageLink();
  const { replies } = useGuestPermissions();
  const { data } = useGuestHeadcount(projectId, { enabled: replies.canRead });
  if (!data || data.people.invited === 0) return null;
  return {
    key: "headcount",
    label: "Replies",
    value: repliesWords(data),
    trailing: (
      <Button
        variant="secondary"
        size="sm"
        {...link(headcountHref(projectId))}
        accessibilityLabel="Open the headcount"
        testID="wedding-headcount-link"
      >
        Open
      </Button>
    ),
  };
}
