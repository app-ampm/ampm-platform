import type { UseMutationResult } from "@tanstack/react-query";

import { isAppError } from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

/**
 * Sends the change a sheet on the wedding's page makes, about a person, a hotel or a venue: says how it
 * went and closes the sheet; `said` gives null where the page shows it by itself, as a ticked step does.
 * A refusal says why and leaves it open; `isShown` answers true for one the
 * form has put on its own fields.
 *
 *   const change = useSheetChange(onClose);
 *   change(remove, member.userId, () => ({ title: "Zoya is off the team", tone: "success" }));
 */
export function useSheetChange(onClose: () => void) {
  const toast = useToast();
  return <Answer, Given>(
    mutation: Pick<UseMutationResult<Answer, Error, Given>, "mutate">,
    given: Given,
    said: (answer: Answer) => ToastOptions | null,
    isShown: (error: Error) => boolean = () => false,
  ): void =>
    mutation.mutate(given, {
      onSuccess: (answer) => {
        const words = said(answer);
        if (words) toast.show(words);
        onClose();
      },
      onError: (error) => {
        if (isShown(error)) return;
        toast.show({
          title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
          tone: "danger",
        });
      },
    });
}
