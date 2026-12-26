import { useTakeRoomingList } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { downloadBase64 } from "@/features/admin/download-base64";

/**
 * Save the list of a hotel's rooms as an Excel file, to send it (AC-30.4, D-385). Only the website version can, so
 * nothing else offers it: the server keeps each file it makes as taken.
 *
 *   const { take, isTaking } = useTakeList(projectId);
 *   take(hotel.id);
 */
export function useTakeList(projectId: string) {
  const toast = useToast();
  const file = useTakeRoomingList(projectId);
  const take = (hotelId: string): void => {
    if (file.isPending) return;
    file.mutate(hotelId, {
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
  return { take, isTaking: file.isPending };
}
