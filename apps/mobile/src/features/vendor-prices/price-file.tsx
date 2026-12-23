import { useAttachVendorProposalFile, useVendorProposalFileLink } from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, type VendorProposalItem } from "@ampm/core";

import { useAttachPaper } from "@/features/weddings/use-attach-paper";

import { FileButtons } from "./file-buttons";

export interface PriceFileProps {
  readonly projectId: string;
  readonly version: VendorProposalItem;
  /** Only a draft takes one, or another in its place. */
  readonly canAttach: boolean;
}

/** The file the family gets with a price: what the vendor would do on paper, or pictures of it. */
export function PriceFile({ projectId, version, canAttach }: PriceFileProps) {
  const { id, hasFile } = version;
  const attach = useAttachVendorProposalFile(projectId);
  const paper = useAttachPaper({
    attach: {
      isPending: attach.isPending,
      mutateAsync: ({ file }) => attach.mutateAsync({ proposalId: id, file }),
    },
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the proposal",
    said: "The file is with the price",
  });
  return (
    <FileButtons
      id={id}
      hasFile={hasFile}
      name="the proposal’s file"
      link={useVendorProposalFileLink(projectId)}
      attach={canAttach ? paper : undefined}
      testID="price-file"
    />
  );
}
