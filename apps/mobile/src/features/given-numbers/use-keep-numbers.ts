import { useGivenNumbersFile } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { downloadBase64 } from "@/features/admin/download-base64";

/**
 * Save the numbers a hotel was given last as an Excel file, to send it (D-381). Only the website version can.
 *
 *   const { keep, isKeeping } = useKeepNumbers(projectId);
 */
export function useKeepNumbers(projectId: string) {
  const toast = useToast();
  const file = useGivenNumbersFile(projectId);
  const keep = (): void => {
    if (file.isPending) return;
    file.mutate(undefined, {
      onSuccess: ({ fileName, workbook }) => {
        downloadBase64(fileName, workbook, "excel");
        toast.show({ title: "Downloaded. Send it to the hotel.", tone: "success" });
      },
      onError: (error) =>
        toast.show({
          title:
            isAppError(error) && error.code === "conflict"
              ? error.message
              : "We couldn’t make the file. Try again.",
          tone: "danger",
        }),
    });
  };
  return { keep, isKeeping: file.isPending };
}
