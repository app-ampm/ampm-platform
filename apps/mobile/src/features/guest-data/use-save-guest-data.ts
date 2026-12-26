import { useTakeGuestData } from "@ampm/api-client";
import { isAppError, type FoundGuest } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { downloadBase64 } from "@/features/admin/download-base64";

/**
 * Save all that AMPM holds of one guest as a PDF, to hand to them (AC-27.2). Only the website version can, so nothing
 * else offers it: the server keeps that it was taken.
 *
 *   const { save, isSaving } = useSaveGuestData();
 *   save(guest);
 */
export function useSaveGuestData() {
  const toast = useToast();
  const file = useTakeGuestData();
  const save = (guest: FoundGuest): void => {
    if (file.isPending) return;
    file.mutate(guest, {
      onSuccess: ({ fileName, pdf }) => {
        downloadBase64(fileName, pdf, "pdf");
        toast.show({ title: `Downloaded. It is for ${guest.name} alone.`, tone: "success" });
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "We couldn’t make the file. Try again.",
          tone: "danger",
        }),
    });
  };
  return { save, isSaving: file.isPending };
}
