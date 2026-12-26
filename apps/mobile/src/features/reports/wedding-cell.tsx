import type { ReportedWedding } from "@ampm/core";

import { areDatesOpen } from "@/features/weddings/dates-open";
import { weddingDays } from "@/features/weddings/weddings.format";

import { TwoLineCell } from "./two-line-cell";

/**
 * The wedding a row is about, with its days under its name.
 *
 *   render: ({ wedding }) => <WeddingCell wedding={wedding} />
 */
export function WeddingCell({ wedding }: { readonly wedding: ReportedWedding }) {
  const days = `${weddingDays(wedding)}${areDatesOpen(wedding) ? ", not fixed" : ""}`;
  return <TwoLineCell title={wedding.name} detail={days} />;
}
