import { useClientVendorPriceFile } from "@ampm/api-client";
import type { ClientVendorProposal } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

export interface PriceFileProps {
  readonly projectId: string;
  readonly price: ClientVendorProposal;
}

/** Opens the file AMPM put with a price, by a link of its own for 15 minutes; nothing where there is none. */
export function PriceFile({ projectId, price: { id, hasFile, versionNumber } }: PriceFileProps) {
  const link = useClientVendorPriceFile(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(id, callbacks));
  if (!hasFile) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="file"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`Open the full offer, version ${versionNumber}`}
      className="self-start"
      testID={`vendor-price-file-${versionNumber}`}
    >
      Open the full offer
    </Button>
  );
}
