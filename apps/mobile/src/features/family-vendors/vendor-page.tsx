import { Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

import { useWeddingStops } from "../own-weddings/use-wedding-stops";
import { WeddingStopNote } from "../own-weddings/wedding-stop-note";
import { EarlierPrices } from "./earlier-prices";
import type { Offer } from "./family-works";
import { useLargeCover } from "./use-large-cover";
import { VendorAbout, WhatYouGet } from "./vendor-about";
import { VendorPhoto } from "./vendor-photo";
import { VendorPrice } from "./vendor-price";
import { VendorRing } from "./vendor-ring";
import { VendorStanding } from "./vendor-standing";
import { VendorTalk } from "./vendor-talk";
import { VendorWork } from "./vendor-work";

export interface VendorPageProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** Whom they chose for the same work, while this one can still be answered. */
  readonly otherChosen: string | undefined;
  /** Their picture is over the page already. */
  readonly hasHero: boolean;
  /** A phone has the answers at the page's foot. */
  readonly isAnsweredAtFoot: boolean;
}

/**
 * A vendor's page under its name (AVendorOffer): what they would do, their work and what is said about them; beside it the
 * price and the answer to it, which come first on a phone.
 *
 *   <VendorPage projectId={wedding.id} offer={offer} otherChosen={undefined} hasHero={false} isAnsweredAtFoot={false} />
 */
export function VendorPage(props: VendorPageProps) {
  const { projectId, offer, otherChosen, hasHero, isAnsweredAtFoot } = props;
  const { option } = offer;
  const { id, vendor } = option;
  const pictured = useLargeCover(projectId, option);
  return (
    <Stack gap={6}>
      <WeddingStopNote stop={useWeddingStops()(projectId)} />
      <VendorStanding offer={offer} otherChosen={otherChosen} />
      <PageColumns
        isSideFirst
        main={
          <>
            {vendor.coverUrl && !hasHero ? (
              <VendorPhoto option={pictured} className="aspect-video overflow-hidden rounded-md" />
            ) : null}
            <WhatYouGet offer={offer} />
            <VendorWork
              projectId={projectId}
              optionId={id}
              name={vendor.name}
              isFirstShown={vendor.coverUrl !== null}
            />
            <VendorAbout option={option} />
            <VendorTalk projectId={projectId} offer={offer} />
          </>
        }
        side={
          <>
            <VendorPrice projectId={projectId} offer={offer} isAnsweredAtFoot={isAnsweredAtFoot} />
            <VendorRing option={option} />
          </>
        }
        foot={<EarlierPrices projectId={projectId} offer={offer} />}
      />
    </Stack>
  );
}
