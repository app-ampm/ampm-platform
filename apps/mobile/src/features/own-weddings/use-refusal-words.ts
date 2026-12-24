import { useRefreshOwnAccess } from "@ampm/api-client";
import { isAppError, WEDDING_REFUSALS } from "@ampm/core";

const REFUSALS: readonly string[] = Object.values(WEDDING_REFUSALS);

/**
 * What to say when a change of the client's did not go through: that their wedding is on hold or closed,
 * when that is why (D-307), or else the page's own words. Their access is then read again, so a page that
 * was open when AMPM put the wedding on hold stops offering what it refuses.
 *
 *   const refusalWords = useRefusalWords();
 *   onError: (error) => toast.show({ title: refusalWords(error, "We couldn’t save that."), tone: "danger" })
 */
export function useRefusalWords(): (error: unknown, otherwise: string) => string {
  const refresh = useRefreshOwnAccess();
  return (error, otherwise) => {
    if (!isAppError(error) || !REFUSALS.includes(error.message)) return otherwise;
    refresh();
    return error.message;
  };
}
