import type { UseMutationResult } from "@tanstack/react-query";

import { isAppError } from "@ampm/core";
import { useToast, type ToastOptions } from "@ampm/ui";

/**
 * Sends the change a sheet on the wedding's page makes, about a person, a hotel or a venue: says how it
 * went and closes the sheet. A refusal says why and leaves it open.
 *
 *   const change = useSheetChange(onClose);
 *   change(remove, member.userId, () => ({ title: "Zoya is off the team", tone: "success" }));
 */
export function useSheetChange(onClose: () => void) {
  const toast = useToast();
  return <Answer, Given>(
    mutation: Pick<UseMutationResult<Answer, Error, Given>, "mutate">,
    given: Given,
    said: (answer: Answer) => ToastOptions,
  ): void =>
    mutation.mutate(given, {
      onSuccess: (answer) => {
        toast.show(said(answer));
        onClose();
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
          tone: "danger",
        }),
    });
}
