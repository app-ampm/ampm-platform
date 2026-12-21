import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Row } from "../layout";
import { ArchImage } from "./arch-image";

export const stories = defineStories({
  title: "ArchImage",
  stories: [
    {
      name: "Gold edge on midnight",
      render: () => (
        <Row gap={3}>
          <ArchImage scene="lake" place="Udaipur" width={106} height={118} edge="gold" />
          <ArchImage scene="garden" place="Udaipur" width={106} height={118} edge="gold" />
          <ArchImage scene="aravalli" place="Udaipur" width={106} height={118} edge="gold" />
        </Row>
      ),
    },
    {
      name: "On a gold card the edge turns to ink",
      render: () => (
        <Card tone="gold">
          <ArchImage scene="garden" width={170} height={184} edge="gold" />
        </Card>
      ),
    },
    {
      name: "Pearl edge on a function's colour",
      render: () => (
        <Row gap={3}>
          <Card tone="mehendi">
            <ArchImage scene="mehendi" width={128} height={140} edge="pearl" />
          </Card>
          <Card tone="sangeet">
            <ArchImage scene="sangeet" width={128} height={140} edge="pearl" />
          </Card>
        </Row>
      ),
    },
    {
      name: "Small, on paper and on a night card",
      render: () => (
        <Row gap={3}>
          <Card tone="paper">
            <ArchImage scene="wedding" width={54} height={62} edge="gold" />
          </Card>
          <Card>
            <ArchImage scene="fort" width={54} height={62} edge="gold" behind="elevated" />
          </Card>
        </Row>
      ),
    },
  ],
});
