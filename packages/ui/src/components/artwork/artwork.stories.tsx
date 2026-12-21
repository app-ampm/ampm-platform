import { PLACE_SCENES, WEDDING_SCENES, type SceneName } from "../../lib/scenes";
import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { Artwork } from "./artwork";

function Scenes({ names }: { readonly names: readonly SceneName[] }) {
  return (
    <Row gap={3} wrap>
      {names.map((name) => (
        <Stack key={name} gap={1}>
          <Artwork name={name} className="h-24 w-32 rounded" />
          <Text variant="caption">{name}</Text>
        </Stack>
      ))}
    </Row>
  );
}

export const stories = defineStories({
  title: "Artwork",
  stories: [
    { name: "Places", render: () => <Scenes names={PLACE_SCENES} /> },
    { name: "The wedding", render: () => <Scenes names={WEDDING_SCENES} /> },
    {
      name: "Palace fronts",
      render: () => (
        <Stack gap={3}>
          <Artwork name="wide-front" className="h-56 w-full" />
          <Artwork name="home-front" className="h-56 w-80" />
        </Stack>
      ),
    },
    {
      name: "Ornaments, kept whole",
      render: () => (
        <Row gap={4} wrap>
          <Artwork name="peacock" fit="contain" className="h-40 w-72" />
          <Artwork name="feather" fit="contain" className="h-24 w-12" />
          <Artwork name="toran" className="h-16 w-96" />
        </Row>
      ),
    },
  ],
});
