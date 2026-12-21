import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { Button } from "./button";

export const stories = defineStories({
  title: "Button",
  stories: [
    {
      name: "Variants",
      description: "One gold primary per screen; deep peacock approves; the alert outline removes.",
      render: () => (
        <Row gap={2} wrap>
          <Button>Request a demo</Button>
          <Button variant="secondary">Explore palaces</Button>
          <Button variant="highlight">Approve version 3</Button>
          <Button variant="here" icon="sliders" accessibilityLabel="Filters, 2 on" />
          <Button variant="ink">Look inside</Button>
          <Button variant="night">See the photos</Button>
          <Button variant="paper">Ask AMPM</Button>
          <Button variant="ghost">Not now</Button>
          <Button variant="link">Change</Button>
          <Button variant="destructive">Remove hotel</Button>
        </Row>
      ),
    },
    {
      name: "Sizes",
      description: "44, 52 and 56 tall.",
      render: () => (
        <Stack gap={3}>
          <Row gap={2} wrap>
            <Button size="sm">Review</Button>
            <Button size="md">Request a demo</Button>
            <Button size="lg">Request a demo</Button>
          </Row>
          <Row gap={2} wrap>
            <Button variant="secondary" size="sm">
              Choose
            </Button>
            <Button variant="secondary" size="md">
              Explore palaces
            </Button>
            <Button variant="secondary" size="lg">
              Explore palaces
            </Button>
          </Row>
        </Stack>
      ),
    },
    {
      name: "With icons",
      render: () => (
        <Row gap={2} wrap>
          <Button icon="plus">New request</Button>
          <Button variant="secondary" iconEnd="arrow-right">
            Continue
          </Button>
          <Button variant="highlight" icon="check">
            Mark cue done
          </Button>
          <Button variant="ghost" size="sm" icon="arrow-left">
            Back
          </Button>
        </Row>
      ),
    },
    {
      name: "Icon only",
      description: "Circles of 44, 52 and 56. Always with accessibilityLabel.",
      render: () => (
        <Row gap={2} wrap>
          <Button icon="plus" accessibilityLabel="New request" />
          <Button variant="secondary" icon="sliders" accessibilityLabel="Filters" />
          <Button variant="highlight" icon="check" accessibilityLabel="Approve" />
          <Button variant="night" icon="heart" accessibilityLabel="Save hotel" />
          <Button variant="ghost" size="sm" icon="x" accessibilityLabel="Close" />
          <Button variant="secondary" size="lg" icon="map" accessibilityLabel="Open map" />
        </Row>
      ),
    },
    {
      name: "Over a photo",
      description: "Floating actions and back buttons over imagery.",
      render: () => (
        <View className="gap-3 rounded-lg bg-function-haldi p-4">
          <Row justify="between">
            <Button variant="night" icon="arrow-left" accessibilityLabel="Back" />
            <Button variant="paper" icon="heart" iconFilled accessibilityLabel="Save hotel" />
          </Row>
          <Button variant="night" size="sm" icon="images">
            32 photos
          </Button>
        </View>
      ),
    },
    {
      name: "Loading",
      description: "The label stays in place (invisible) so the button keeps its size.",
      render: () => (
        <Row gap={2} wrap>
          <Button loading>Request a demo</Button>
          <Button variant="secondary" loading>
            Explore palaces
          </Button>
          <Button variant="highlight" loading>
            Approve version 3
          </Button>
          <Button variant="destructive" loading>
            Remove hotel
          </Button>
        </Row>
      ),
    },
    {
      name: "Disabled",
      description: "Every variant: a dashed line, and a label that says what would open it.",
      render: () => (
        <Row gap={2} wrap>
          <Button disabled>Request a demo</Button>
          <Button variant="secondary" size="sm" disabled>
            Unavailable
          </Button>
          <Button variant="highlight" icon="check" disabled>
            Go live opens at 10 of 10
          </Button>
          <Button variant="night" icon="heart" accessibilityLabel="Save hotel" disabled />
        </Row>
      ),
    },
    {
      name: "Full width",
      render: () => (
        <Stack gap={2}>
          <Button fullWidth size="lg">
            Confirm booking
          </Button>
          <Text variant="caption" align="center">
            Sticky footers and sheets use the full width.
          </Text>
        </Stack>
      ),
    },
  ],
});
