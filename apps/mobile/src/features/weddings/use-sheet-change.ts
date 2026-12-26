import { isThroughPhone } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

/** Said in place of a change's own words while AMPM hasn't got it: nobody has been told, and nothing is certain yet. */
export const WAITS_FOR_SIGNAL: ToastOptions = {
  title: "Kept on this phone. It goes out when there’s a signal",
  tone: "info",
};

/** Whether what was done waits on this phone for a signal (D-413). */
export const isWaiting = (answer: unknown): boolean => isThroughPhone(answer) && answer.isWaiting;

/**
 * Sends the change a sheet on the wedding's page makes, about a person, a hotel or a venue: says how it
 * went and closes the sheet; `said` gives null where the page shows it by itself, as a ticked step does.
 * What waits on a phone for a signal is said in words of its own (D-413). A refusal says why and leaves it open; `isShown` answers true for one the
 * form has put on its own fields.
 *
 *   const change = useSheetChange(onClose);
 *   change(remove, member.userId, () => ({ title: "Zoya is off the team", tone: "success" }));
 */
export function useSheetChange(onClose: () => void) {
  const toast = useToast();
  return <Answer, Given>(
    mutation: { readonly mutateAsync: (given: Given) => Promise<Answer> },
    given: Given,
    said: (answer: Answer) => ToastOptions | null,
    isShown: (error: Error) => boolean = () => false,
  ): void => {
    const saved = (answer: Answer): void => {
      const words = isWaiting(answer) ? WAITS_FOR_SIGNAL : said(answer);
      if (words) toast.show(words);
      onClose();
    };
    const refused = (error: Error): void => {
      if (isShown(error)) return;
      toast.show({
        title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
        tone: "danger",
      });
    };
    // The promise, not mutate's callbacks: those are dropped once the button that was pressed is off the page,
    // as "Take it" is the moment it is taken.
    void mutation.mutateAsync(given).then(saved, refused);
  };
}
