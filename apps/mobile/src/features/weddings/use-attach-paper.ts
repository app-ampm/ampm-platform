import type { UseMutationResult } from "@tanstack/react-query";

import { MAX_DOCUMENT_UPLOAD_BYTES } from "@ampm/core";
import { pickFile, useToast } from "@ampm/ui";

import { useSheetChange } from "./use-sheet-change";

const LIMIT_MB = MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024);

export interface PaperToAttach<Answer> {
  readonly attach: Pick<
    UseMutationResult<Answer, Error, { readonly file: BodyInit }>,
    "mutateAsync" | "isPending"
  >;
  /** The kinds of file the server takes for it. */
  readonly types: readonly string[];
  /** What it is, as "Attach … from the website" names it. */
  readonly name: string;
  /** Said once it is there. */
  readonly said: string;
}

/**
 * Picks a paper in a browser and sends it; one that is too big never leaves the machine. The phone app has no way
 * to pick a file yet, and says so.
 *
 *   const { choose, isPending } = useAttachPaper({ attach, types, name: "the contract", said: "…" });
 */
export function useAttachPaper<Answer>({ attach, types, name, said }: PaperToAttach<Answer>) {
  const toast = useToast();
  const change = useSheetChange(() => undefined);
  const choose = async (): Promise<void> => {
    if (attach.isPending) return;
    const picked = await pickFile(types.join(","));
    if (!picked) {
      toast.show({ title: `Attach ${name} from the website`, tone: "info" });
      return;
    }
    if (picked.sizeBytes > MAX_DOCUMENT_UPLOAD_BYTES) {
      toast.show({ title: `This file is over the ${LIMIT_MB} MB limit`, tone: "danger" });
      return;
    }
    change(attach, { file: picked.file }, () => ({ title: said, tone: "success" }));
  };
  return { choose: () => void choose(), isPending: attach.isPending };
}
