import { contentKindAccept, documentTypeKinds, type DocumentType } from "@ampm/core";
import { pickFile, useToast, type PickedFile } from "@ampm/ui";

/**
 * Picks a file of the kinds one of these documents may be; null when none was picked. A phone app has no dialog yet, and
 * says where there is one.
 *
 *   const pick = useChooseFile(["identity"]);
 *   const picked = await pick();
 */
export function useChooseFile(types: readonly DocumentType[]): () => Promise<PickedFile | null> {
  const toast = useToast();
  return async () => {
    const kinds = new Set(types.flatMap((type) => documentTypeKinds(type)));
    const picked = await pickFile(contentKindAccept([...kinds]));
    if (!picked) toast.show({ title: "Add files from the website", tone: "info" });
    return picked;
  };
}
