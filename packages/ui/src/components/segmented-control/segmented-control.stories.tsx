import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Text } from "../text";
import { SegmentedControl } from "./segmented-control";
import type { SegmentedControlProps } from "./segmented-control.types";

type DemoProps = Omit<SegmentedControlProps, "value" | "onChange"> & { readonly initial: string };

function Demo({ initial, ...props }: DemoProps) {
  const [value, setValue] = useState(initial);
  return <SegmentedControl value={value} onChange={setValue} {...props} />;
}

const HOTEL_SECTIONS = [
  { value: "overview", label: "Overview" },
  { value: "rooms", label: "Rooms" },
  { value: "venues", label: "Venues" },
  { value: "rates", label: "Rates" },
  { value: "menus", label: "Menus" },
  { value: "location", label: "Location" },
] as const;

export const stories = defineStories({
  title: "SegmentedControl",
  stories: [
    {
      name: "On a track",
      description: "One track: the selected segment is peacock on night, midnight on paper.",
      render: () => (
        <Demo
          accessibilityLabel="Hotel sections"
          options={HOTEL_SECTIONS.slice(0, 4)}
          initial="overview"
        />
      ),
    },
    {
      name: "A record's sections",
      description: "Separate pills, the open section filled.",
      render: () => (
        <Demo
          accessibilityLabel="Hotel record"
          variant="tabs"
          options={HOTEL_SECTIONS.slice(0, 4)}
          initial="rates"
        />
      ),
    },
    {
      name: "An area's pages",
      description: "Over the portal's hotel pages: only the page you are on is filled.",
      render: () => (
        <Demo
          accessibilityLabel="Hotels"
          variant="nav"
          options={[
            { value: "venue", label: "Find a venue" },
            { value: "places", label: "Places" },
            { value: "search", label: "Search" },
          ]}
          initial="venue"
        />
      ),
    },
    {
      name: "Full width with counts",
      description: "Waiting and Decided, and the enquiry or demo switch.",
      render: () => (
        <Stack gap={3}>
          <Demo
            accessibilityLabel="Approvals"
            fullWidth
            options={[
              { value: "waiting", label: "Waiting", badge: 4 },
              { value: "decided", label: "Decided", badge: 11 },
            ]}
            initial="waiting"
          />
          <Demo
            accessibilityLabel="Request type"
            fullWidth
            options={[
              { value: "enquiry", label: "Send an enquiry" },
              { value: "demo", label: "Request a demo" },
            ]}
            initial="demo"
          />
          <Demo
            accessibilityLabel="Parts of your wedding"
            fullWidth
            share="by-label"
            options={[
              { value: "programme", label: "Programme" },
              { value: "vendors", label: "Vendors" },
              { value: "budget", label: "Budget" },
              { value: "about", label: "Details" },
            ]}
            initial="vendors"
          />
        </Stack>
      ),
    },
    {
      name: "Scrollable strip",
      description:
        "The hotel page tabs: scroll sideways, the selected tab stays centred, and an arrow stands at an end that hides some.",
      render: () => (
        <Demo
          accessibilityLabel="Hotel sections"
          scrollable
          options={HOTEL_SECTIONS}
          initial="rates"
        />
      ),
    },
    {
      name: "Small, with a disabled segment",
      render: () => (
        <Stack gap={2}>
          <Demo
            accessibilityLabel="Season"
            size="sm"
            options={[
              { value: "winter", label: "Winter 2026–27" },
              { value: "summer", label: "Summer 2027" },
              { value: "monsoon", label: "Monsoon 2027", disabled: true },
            ]}
            initial="winter"
          />
          <Text variant="caption" tone="muted">
            Monsoon rates are not published yet.
          </Text>
        </Stack>
      ),
    },
  ],
});
