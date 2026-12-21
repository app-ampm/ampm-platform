import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Text } from "../text";
import { GlassPanel } from "./glass-panel";

export const stories = defineStories({
  title: "GlassPanel (until step 12: use Card)",
  stories: [
    {
      name: "Base: cards, panels, nav",
      render: () => (
        <GlassPanel className="p-5">
          <Stack gap={1}>
            <Text variant="eyebrow">Total discovery</Text>
            <Text variant="heading">Find your venue</Text>
            <Text>A night card.</Text>
          </Stack>
        </GlassPanel>
      ),
    },
    {
      name: "Peacock: selected, verified, offline",
      render: () => (
        <GlassPanel recipe="peacock" className="p-5">
          <Stack gap={1}>
            <Text variant="eyebrow">Offline-safe</Text>
            <Text variant="heading">Deep peacock</Text>
            <Text>Settled or safe.</Text>
          </Stack>
        </GlassPanel>
      ),
    },
    {
      name: "Gold: live, needs-you",
      render: () => (
        <GlassPanel recipe="gold" className="p-5">
          <Stack gap={1}>
            <Text variant="eyebrow">Needs you</Text>
            <Text variant="heading">Gold</Text>
            <Text>The one thing that needs you.</Text>
          </Stack>
        </GlassPanel>
      ),
    },
  ],
});
