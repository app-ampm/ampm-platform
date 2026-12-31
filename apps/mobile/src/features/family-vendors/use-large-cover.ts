import { useClientVendorWork } from "@ampm/api-client";
import type { ClientVendorOption } from "@ampm/core";

/**
 * A vendor with a copy of its first picture that is sharp across a page, once their work is read: the one a card has is
 * 400 wide. It is the same picture, the first of their work a family may see.
 *
 *   const option = useLargeCover(wedding.id, offer.option);
 */
export function useLargeCover(projectId: string, option: ClientVendorOption): ClientVendorOption {
  const { data } = useClientVendorWork(projectId, option.id);
  const large = data?.gallery[0]?.webUrl;
  if (!large || !option.vendor.coverUrl) return option;
  return { ...option, vendor: { ...option.vendor, coverUrl: large } };
}
