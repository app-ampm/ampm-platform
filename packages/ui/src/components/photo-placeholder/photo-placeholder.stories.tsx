import { sceneFor } from "../../lib/scenes";
import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { PhotoPlaceholder } from "./photo-placeholder";

const HOTELS = ["hotel-1", "hotel-2", "hotel-3", "hotel-4"];

export const stories = defineStories({
  title: "PhotoPlaceholder",
  stories: [
    {
      name: "A place",
      render: () => (
        <PhotoPlaceholder
          scene={sceneFor("Udaipur")}
          place="Udaipur"
          className="h-56 w-full rounded-xl"
        />
      ),
    },
    {
      name: "The hotels of one place share its drawings",
      render: () => (
        <Row gap={3} wrap>
          {HOTELS.map((hotel) => (
            <PhotoPlaceholder
              key={hotel}
              scene={sceneFor("Udaipur", hotel)}
              place="Udaipur"
              className="h-32 w-40 rounded"
            />
          ))}
        </Row>
      ),
    },
    {
      name: "Small, in a row",
      render: () => (
        <Stack gap={2}>
          <PhotoPlaceholder scene="sangeet" className="h-12 w-16 rounded" />
          <PhotoPlaceholder scene="thali" className="h-12 w-16 rounded" />
        </Stack>
      ),
    },
  ],
});
