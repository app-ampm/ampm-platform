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
    // Under the words, which are long for a panel at the side.
    below: (
      <Button
        variant="link"
        size="sm"
        {...link(headcountHref(projectId))}
        className="self-start"
        testID="wedding-headcount-link"
      >
        Open the headcount
      </Button>
    ),
  };
}
