import { clientAmount } from "@ampm/core";

import type { PricePart } from "../../components/price-bar";

/** A sample price in parts for the gallery; money never stands in the stories themselves (sample-amounts.ts). */
export const SAMPLE_PRICE: readonly PricePart[] = [
  {
    key: "rooms",
    label: "Rooms",
    detail: "80 rooms for three nights",
    amount: clientAmount(432_000_000),
  },
  {
    key: "food",
    label: "Food",
    detail: "260 guests at three functions",
    amount: clientAmount(265_200_000),
  },
  {
    key: "venues",
    label: "Venues",
    detail: "Courtyard, hall and lawn",
    amount: clientAmount(97_000_000),
  },
  { key: "service", label: "Service charge", detail: "10%", amount: clientAmount(79_420_000) },
  { key: "taxes", label: "Taxes", detail: "18%", amount: clientAmount(157_251_600) },
];
