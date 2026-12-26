import { useTakeDriversSheet } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { downloadBase64 } from "@/features/admin/download-base64";

/**
 * Save a day of the cars as a PDF, to print it for the drivers (D-389). Only the website version can, so nothing else
 * offers it: the server keeps that each one was taken.
 *
 *   const { print, isPrinting } = useDriversSheet(projectId);
 *   print("2027-02-12");
 */
export function useDriversSheet(projectId: string) {
  const toast = useToast();
  const file = useTakeDriversSheet(projectId);
  const print = (date: string): void => {
    if (file.isPending) return;
    file.mutate(date, {
      onSuccess: ({ fileName, pdf }) => {
        downloadBase64(fileName, pdf, "pdf");
        toast.show({ title: "Downloaded. Print it for the drivers.", tone: "success" });
      },
      onError: (error) =>
        toast.show({
          title:
            isAppError(error) && error.code === "conflict"
              ? error.message
              : "We couldn’t make the sheet. Try again.",
          tone: "danger",
        }),
    });
  };
  return { print, isPrinting: file.isPending };
}
