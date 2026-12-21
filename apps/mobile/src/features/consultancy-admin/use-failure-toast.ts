import { useToast } from "@ampm/ui";

import { errorMessage } from "./consultancy-admin.form";

/**
 * A failed write says why, in the API's words where it gave any.
 *
 *   const fail = useFailureToast();
 *   share.mutate(undefined, { onError: fail("Could not send the proposal") });
 */
export function useFailureToast(): (fallback: string) => (error: unknown) => void {
  const toast = useToast();
  return (fallback) => (error) => {
    toast.show({ title: errorMessage(error, fallback), tone: "danger" });
  };
}
