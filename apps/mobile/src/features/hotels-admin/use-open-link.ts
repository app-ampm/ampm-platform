import { Linking } from "react-native";

import { isAppError, type DocumentLinkView } from "@ampm/core";
import { useToast } from "@ampm/ui";

interface Callbacks {
  readonly onSuccess: (link: DocumentLinkView) => void;
  readonly onError: (error: Error) => void;
}

/**
 * Open a stored file through a 15-minute link (D-187 §6): each press has one made, a recorded access, and opens
 * it in a new tab; a refusal is a toast in the API's words. A press while one is being made does nothing.
 *
 *   const link = useClientInvoiceLink(milestone.id);
 *   const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
 */
export function useOpenLink(isPending: boolean, mint: (callbacks: Callbacks) => void): () => void {
  const toast = useToast();
  return () => {
    if (isPending) return;
    mint({
      onSuccess: ({ url }) => void Linking.openURL(url),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Could not open the file",
          tone: "danger",
        }),
    });
  };
}
