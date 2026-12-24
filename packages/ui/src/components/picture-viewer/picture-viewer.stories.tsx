import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Button } from "../button";
import { PictureViewer } from "./picture-viewer";

function LookCloser() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" icon="expand" onPress={() => setOpen(true)}>
        See it larger
      </Button>
      <PictureViewer
        open={isOpen}
        onClose={() => setOpen(false)}
        source={{ uri: "https://picsum.photos/seed/ampm/1500/1000" }}
        alt="Lakeside pavilion at dusk"
        caption="The pavilion, seen from the lake"
      />
    </>
  );
}

export const stories = defineStories({
  title: "Picture viewer",
  stories: [{ name: "Over the whole window", render: () => <LookCloser /> }],
});
