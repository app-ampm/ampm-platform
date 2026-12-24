import { useState } from "react";

import { defineStories } from "../../stories/define";
import type { FunctionColour } from "../function-mark";
import { Row } from "../layout";
import { FilterChip } from "./filter-chip";

const FILTERS = ["Verified rates", "Lake view", "Palace", "Outdoor venue", "300+"].map((label) => ({
  label,
  of: undefined,
}));

const FUNCTIONS = [
  { label: "Mehendi", of: "mehendi" },
  { label: "Haldi", of: "haldi" },
  { label: "Sangeet", of: "sangeet" },
  { label: "Wedding", of: "wedding" },
] as const;

interface ToggleRowProps {
  readonly chips: readonly { readonly label: string; readonly of: FunctionColour | undefined }[];
  readonly startsOn: readonly string[];
}

/** A row the reader can toggle, as on the search screens (the screen owns the selection). */
function ToggleRow({ chips, startsOn }: ToggleRowProps) {
  const [on, setOn] = useState<ReadonlySet<string>>(new Set(startsOn));
  const toggle = (label: string) =>
    setOn((current) => {
      const next = new Set(current);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  return (
    <Row gap={2} wrap>
      {chips.map(({ label, of }) => (
        <FilterChip
          key={label}
          kind="filter"
          of={of}
          label={label}
          selected={on.has(label)}
          onPress={() => toggle(label)}
        />
      ))}
    </Row>
  );
}

export const stories = defineStories({
  title: "FilterChip",
  stories: [
    {
      name: "Search filters",
      description: "Several can be on: peacock with a tick. Tap to toggle.",
      render: () => <ToggleRow chips={FILTERS} startsOn={["Verified rates", "Lake view"]} />,
    },
    {
      name: "Wedding functions",
      description:
        "One that is on takes its function's own colour, with a tick; its name says which.",
      render: () => <ToggleRow chips={FUNCTIONS} startsOn={["Sangeet", "Wedding"]} />,
    },
    {
      name: "One function of several",
      description:
        "A page about one at a time: it has its function's colour, the rest their marks.",
      render: () => (
        <Row gap={2} wrap>
          <FilterChip of="mehendi" label="Mehendi" />
          <FilterChip of="sangeet" label="Sangeet" selected />
          <FilterChip of="wedding" label="Pheras" />
          <FilterChip of="other" label="Reception" />
        </Row>
      ),
    },
    {
      name: "Views of a list",
      description: "One at a time: the view on is filled with pearl, midnight on paper.",
      render: () => (
        <Row gap={2} wrap>
          <FilterChip label="All" count={214} selected />
          <FilterChip label="Old rates" count={27} />
          <FilterChip label="No photos" count={8} />
        </Row>
      ),
    },
    {
      name: "States",
      render: () => (
        <Row gap={2} wrap>
          <FilterChip label="Heritage" />
          <FilterChip label="Heritage" selected />
          <FilterChip label="Separate veg kitchen" disabled />
          <FilterChip label="Lake view" selected disabled />
        </Row>
      ),
    },
    {
      name: "Icons and counts",
      render: () => (
        <Row gap={2} wrap>
          <FilterChip label="Filters" icon="sliders" count={2} />
          <FilterChip label="Palace" icon="castle" selected />
          <FilterChip label="Lake view" icon="map-pin" count={6} />
        </Row>
      ),
    },
  ],
});
