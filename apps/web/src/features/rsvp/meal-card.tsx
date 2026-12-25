import { useState } from "react";
import { cn, textStyles } from "@ampm/ui/styles";
import { ChoiceSegments } from "@ampm/web-forms";
import { RSVP_FOOD_REFUSAL, type DietaryPreference } from "@ampm/core";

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
 * What one person eats, and what the hospitality team has to know (Rsvp-4-Meals). "Other" opens the field to say what.
 *
 *   <MealCard person={meera} isMissing={false} onFood={…} onNeeds={…} />
 */
export function MealCard({ person, isMissing, onFood, onNeeds }: MealCardProps) {
  const { meals } = useRsvpCopy();
  const { id, name, food } = person;
  const [isOpen, setOpen] = useState(false);
  const fields = `rsvp-needs-${id}`;
  return (
    <li className="flex flex-col gap-2.5 rounded-lg bg-surface-elevated px-3.5 py-3">
      <div className="flex items-center gap-3">
        <h2 className={cn(textStyles({ variant: "subheading" }), "min-w-0 shrink-0 break-words")}>
          {name}
        </h2>
        <NeedsButton
          {...{ person, isOpen }}
          controls={fields}
          onPress={() => setOpen((was) => !was)}
        />
      </div>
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
        error={isMissing ? RSVP_FOOD_REFUSAL : undefined}
        required
      />
      {isOpen ? <NeedsFields id={fields} person={person} onChange={onNeeds} /> : null}
    </li>
  );
}
