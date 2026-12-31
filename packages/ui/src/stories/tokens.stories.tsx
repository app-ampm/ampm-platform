import { View } from "react-native";

import { Row, Stack } from "../components/layout";
import { Text, type TextTone, type TextVariant } from "../components/text";
import { cn } from "../lib/cn";
import { defineStories } from "./define";
import { SAMPLE_AMOUNTS } from "./fixtures/sample-amounts";

// Dusk's tokens as the classes that draw them (docs/design/dusk.md §1 to §3). No
// value is written here: every swatch is a class, every number a label.

interface SwatchSpec {
  /** The fill as a component writes it. */
  readonly className: string;
  readonly name: string;
  readonly role: string;
}

const COLOURS: readonly SwatchSpec[] = [
  { className: "bg-surface", name: "surface", role: "the canvas, or the card you are on" },
  { className: "bg-surface-elevated", name: "surface-elevated", role: "a panel" },
  { className: "bg-surface-inset", name: "surface-inset", role: "rows, tracks, skeletons" },
  { className: "bg-field", name: "field", role: "where people type" },
  { className: "bg-brand", name: "brand", role: "the main action" },
  { className: "bg-highlight", name: "highlight", role: "what is chosen" },
  { className: "bg-highlight-deep", name: "highlight-deep", role: "a quiet solid button" },
  { className: "bg-waiting", name: "waiting", role: "waiting on someone else" },
];

const FUNCTIONS: readonly SwatchSpec[] = [
  { className: "bg-function-mehendi", name: "Mehendi", role: "one look for every function" },
  { className: "bg-function-haldi", name: "Haldi", role: "one look for every function" },
  { className: "bg-function-sangeet", name: "Sangeet", role: "one look for every function" },
  { className: "bg-function-wedding", name: "Wedding", role: "one look for every function" },
  { className: "bg-food-veg", name: "Veg", role: "only ever a vegetarian dish" },
  { className: "bg-food-non-veg", name: "Non-veg", role: "only ever a dish that isn’t" },
];

const STRENGTHS: readonly { readonly tone: TextTone; readonly role: string }[] = [
  { tone: "primary", role: "headings and values" },
  { tone: "body", role: "running text" },
  { tone: "muted", role: "labels and metadata" },
  { tone: "accent", role: "links, the emphasised word" },
  { tone: "alert", role: "late, refused, wrong" },
];

const RADII: readonly { readonly className: string; readonly label: string }[] = [
  { className: "rounded-xs", label: "2, buttons, labels" },
  { className: "rounded", label: "3, fields, pictures" },
  { className: "rounded-lg", label: "4, any card" },
  { className: "rounded-full", label: "round, chips, avatars" },
];

const RAMP: readonly {
  readonly variant: TextVariant;
  readonly sample: string;
  readonly spec: string;
}[] = [
  { variant: "display", sample: "Palaces", spec: "display, Cormorant Garamond 42" },
  { variant: "title", sample: "Find your venue", spec: "title, Cormorant Garamond 42" },
  { variant: "heading", sample: "Raj Niwas Palace", spec: "heading, Cormorant Garamond 30" },
  { variant: "quote", sample: "They thought of the rain.", spec: "quote, Cormorant Garamond 26" },
  { variant: "subheading", sample: "Lakeside lawn", spec: "subheading, Manrope 600 16" },
  { variant: "body", sample: "Tea is at four, on the terrace.", spec: "body, Manrope 400 16" },
  {
    variant: "data",
    sample: `${SAMPLE_AMOUNTS.weddingBudget}, 12 to 14 Feb 2027`,
    spec: "data, Manrope 600 14, tabular",
  },
  { variant: "greeting", sample: "शुभ विवाह", spec: "greeting, Tiro Devanagari Hindi" },
];

/** A colour by its class (never a hex), with its name and what it is for. */
function Swatch({ className, name, role }: SwatchSpec) {
  return (
    <Stack gap={1} className="w-28">
      <View className={cn("h-12 rounded border-1.5 border-field-edge", className)} />
      <Text variant="label">{name}</Text>
      <Text variant="caption">{role}</Text>
    </Stack>
  );
}

function SwatchRow({ swatches }: { readonly swatches: readonly SwatchSpec[] }) {
  return (
    <Row gap={3} wrap align="start">
      {swatches.map((swatch) => (
        <Swatch key={swatch.name} {...swatch} />
      ))}
    </Row>
  );
}

function Strengths() {
  return (
    <Stack gap={2}>
      {STRENGTHS.map(({ tone, role }) => (
        <Text key={tone} variant="subheading" tone={tone} accessibilityRole="none">
          {`${tone}: ${role}`}
        </Text>
      ))}
    </Stack>
  );
}

function Radii() {
  return (
    <Row gap={3} wrap align="start">
      {RADII.map(({ className, label }) => (
        <Stack key={label} gap={1} className="w-24">
          <View className={cn("h-14 w-20 bg-surface-inset", className)} />
          <Text variant="caption">{label}</Text>
        </Stack>
      ))}
    </Row>
  );
}

function Ramp() {
  return (
    <Stack gap={3}>
      {RAMP.map(({ variant, sample, spec }) => (
        <Stack key={variant} gap={1}>
          <Text variant={variant}>{sample}</Text>
          <Text variant="caption">{spec}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

/** The ring round a focused control; native shows the edge alone. */
function FocusRing() {
  return (
    <View className="p-2">
      <View className="h-12.5 w-40 rounded border-1.5 border-focus bg-field web:shadow-halo" />
    </View>
  );
}

export const stories = defineStories({
  title: "Tokens",
  stories: [
    { name: "Colours", render: () => <SwatchRow swatches={COLOURS} /> },
    { name: "The four functions", render: () => <SwatchRow swatches={FUNCTIONS} /> },
    { name: "Text colours", render: () => <Strengths /> },
    { name: "Radii", render: () => <Radii /> },
    { name: "Type ramp", render: () => <Ramp /> },
    { name: "Focus", render: () => <FocusRing /> },
  ],
});
