import { defineStories } from "../../stories/define";
import { SAMPLE_PRICE } from "../../stories/fixtures/sample-price";
import { Card } from "../card";
import { PriceBar } from "./price-bar";

export const stories = defineStories({
  title: "PriceBar",
  stories: [
    {
      name: "A proposal’s price in five parts",
      render: () => (
        <Card tone="ivory">
          <PriceBar parts={SAMPLE_PRICE} />
        </Card>
      ),
    },
    {
      name: "Its lines alone, on a page",
      render: () => <PriceBar parts={SAMPLE_PRICE} hasBar={false} />,
    },
    {
      name: "One part: only its line",
      render: () => (
        <Card tone="ivory">
          <PriceBar parts={SAMPLE_PRICE.slice(0, 1)} />
        </Card>
      ),
    },
  ],
});
