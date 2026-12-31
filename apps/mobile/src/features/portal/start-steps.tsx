import { useDestinations } from "@ampm/api-client";
import { countWord, listInWords } from "@ampm/core";
import { NumberedList, Section, type NumberedListItem } from "@ampm/ui";

const NAMED = 3;

/** "Udaipur, Jaipur, Goa and three more.", from the places AMPM has hotels in. */
export function placesLine(names: readonly string[]): string {
  if (names.length === 0) return "Each one lists the hotels we’ve checked there.";
  const more = names.length - NAMED;
  if (more <= 0) return `${listInWords(names)}.`;
  return `${names.slice(0, NAMED).join(", ")} and ${countWord(more)} more.`;
}

/** How a hotel is found here, in order (AStart); asking about dates only where their plan has it. */
export function StartSteps({ canAsk }: { readonly canAsk: boolean }) {
  const places = useDestinations().data?.items ?? [];
  const items: NumberedListItem[] = [
    { key: "place", title: "Pick a place", detail: placesLine(places.map(({ name }) => name)) },
    {
      key: "save",
      title: "Save the hotels you like",
      detail: "Press the heart. Two or more can be compared.",
    },
    ...(canAsk
      ? [
          {
            key: "ask",
            title: "Ask about your dates",
            detail: "We speak to the hotels, and answer you here.",
          },
        ]
      : []),
  ];
  return (
    <Section title={`${canAsk ? "Three" : "Two"} steps to a hotel`} testID="start-steps">
      <NumberedList items={items} />
    </Section>
  );
}
