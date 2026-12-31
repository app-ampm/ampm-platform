import { Stack } from "@ampm/ui";

import { ListPart } from "@/components/list-part";

import { papersToLookAt } from "./vendor-papers";
import type { VendorsListProps } from "./vendor-picking";
import { VendorsPageTable } from "./vendors-page-table";

/**
 * The vendors on a phone while every one of them is asked for: whose contract for the next wedding is not signed, then
 * everyone else. Once the list is narrowed, or some are being picked, it is one list.
 *
 *   <VendorsParts vendors={page.items} work={work} linkTo={linkTo} />
 */
export function VendorsParts({ vendors, work, ...rest }: VendorsListProps) {
  const papers = work && !rest.picking ? papersToLookAt(vendors, work) : [];
  const others = vendors.filter((vendor) => !papers.includes(vendor));
  if (papers.length === 0) return <VendorsPageTable vendors={vendors} work={work} {...rest} />;
  return (
    <Stack gap={8}>
      <ListPart title="Papers to look at" testID="vendors-papers">
        <VendorsPageTable vendors={papers} work={work} {...rest} />
      </ListPart>
      {others.length > 0 ? (
        <ListPart title="Everyone else" testID="vendors-others">
          <VendorsPageTable vendors={others} work={work} {...rest} />
        </ListPart>
      ) : null}
    </Stack>
  );
}
