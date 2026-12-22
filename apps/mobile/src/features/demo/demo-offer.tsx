import { useClientWeddings } from "@ampm/api-client";
import { Columns, useLayoutAt } from "@ampm/ui";

import { DemoPriceCard } from "./demo-price-card";
import { SampleWeddingCard } from "./sample-wedding-card";
import { useOnlyPlan } from "./use-only-plan";

/**
 * Under a demo's hotels: the sample wedding to look around, beside what the real thing costs at a desk
 * (Portal-Demo) and over it on a phone. Each is left out while there is none, so with weddings switched off
 * the price stands alone.
 *
 *   <DemoOffer />
 */
export function DemoOffer() {
  const isDesktop = useLayoutAt("lg");
  const sample = useClientWeddings().data?.items[0];
  const plan = useOnlyPlan();
  const card = sample ? <SampleWeddingCard wedding={sample} /> : null;
  const price = plan ? <DemoPriceCard plan={plan} /> : null;
  if (isDesktop && card && price) {
    return (
      <Columns ratios={[2.9, 1]}>
        {card}
        {price}
      </Columns>
    );
  }
  return (
    <>
      {card}
      {price}
    </>
  );
}
