import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { PinMark } from "./pin-mark";
import type { PicturePlace } from "./picture-place";
import { PinnedPicture } from "./pinned-picture";

const sample = { uri: "https://picsum.photos/seed/ampm/1500/1000" };

const PINS = [
  { id: "canopy", number: 1, x: 0.3, y: 0.35, label: "Comment 1: Can the canopy be ivory?" },
  { id: "corner", number: 2, x: 0.95, y: 0.05, label: "Comment 2: More lanterns here." },
];

function Pins({ isOpen }: { readonly isOpen: boolean }) {
  const [selectedId, setSelectedId] = useState<string | null>("canopy");
  const [placing, setPlacing] = useState<PicturePlace | null>(null);
  return (
    <PinnedPicture
      source={sample}
      alt="Lakeside pavilion at dusk"
      pins={PINS}
      selectedId={selectedId}
      onPin={setSelectedId}
      onPlace={isOpen ? setPlacing : undefined}
      placing={placing}
      className="h-72 w-full bg-surface-inset"
    />
  );
}

export const stories = defineStories({
  title: "Pinned picture",
  stories: [
    { name: "Press a place to add a pin", render: () => <Pins isOpen /> },
    { name: "Only to read", render: () => <Pins isOpen={false} /> },
    {
      name: "The number beside a comment's words",
      render: () => (
        <Stack gap={3}>
          <Row gap={3}>
            <PinMark number={1} />
            <PinMark number={2} isSelected />
            <PinMark number={null} />
          </Row>
        </Stack>
      ),
    },
  ],
});
