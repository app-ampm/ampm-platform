import { useState } from "react";
import { cardStyles, cn, textStyles } from "@ampm/ui/styles";
import { ChoiceSegments } from "@ampm/web-forms";
import type { DietaryPreference } from "@ampm/core";

import { NeedsButton, NeedsFields } from "./needs-fields";
import type { Person } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import type { Needs } from "./rsvp-draft";

/** The common ones first, in two rows of three on a phone. */
const FOODS: readonly DietaryPreference[] = [
  "veg",
  "non_veg",
  "jain",
  "eggetarian",
  "vegan",
  "other",
];

/** The name of somebody's choice, for the page that moves focus to the first one missing. */
export const foodField = (id: string): string => `rsvp-food-${id}`;

export interface MealCardProps {
  readonly person: Person;
  /** The guest pressed on without saying what this person eats. */
  readonly isMissing: boolean;
  readonly onFood: (food: DietaryPreference) => void;
  readonly onNeeds: (change: Partial<Needs>) => void;
}

/**
 * What one person eats, and what the hospitality team has to know (ARsvpMeals). "Other" opens the field to say what.
 *
 *   <MealCard person={meera} isMissing={false} onFood={…} onNeeds={…} />
 */
export function MealCard({ person, isMissing, onFood, onNeeds }: MealCardProps) {
  const { meals } = useRsvpCopy();
  const { id, name, food } = person;
  const [isOpen, setOpen] = useState(false);
  const fields = `rsvp-needs-${id}`;
  return (
    <li
      className={cn(
        cardStyles({ padding: "none" }),
        "gap-3 px-4 pb-2.5 pt-4 md:px-6 md:pt-5",
        // Beside two others at a desk while its fields are open, so that no hole opens in the grid.
        isOpen && "lg:row-span-2",
      )}
    >
      <h2 className={cn(textStyles({ variant: "subheading" }), "break-words text-lg")}>{name}</h2>
      <ChoiceSegments
        name={foodField(id)}
        legend={meals.eats(name)}
        isLegendHidden
        look="outline"
        options={FOODS.map((value) => ({ value, label: meals.foods[value] }))}
        value={food ?? ""}
        onChange={({ target }) => {
          const next = target.value as DietaryPreference;
          onFood(next);
          if (next === "other") setOpen(true);
        }}
        error={isMissing ? meals.missing : undefined}
        required
      />
      <NeedsButton
        {...{ person, isOpen }}
        controls={fields}
        onPress={() => setOpen((was) => !was)}
      />
      {isOpen ? <NeedsFields id={fields} person={person} onChange={onNeeds} /> : null}
    </li>
  );
}
