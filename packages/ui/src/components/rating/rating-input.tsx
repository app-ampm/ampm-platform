import { useId } from "react";
import { Pressable, View } from "react-native";

import { RATING_MAX } from "@ampm/core";

import { uiCopy } from "../../copy";
import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { FieldMessage, requiredLabel } from "../input/input.parts";
import { FLOWERS } from "./rating";
import { RatingFlower } from "./rating-flower";

export interface RatingInputProps {
  /** What is rated, for screen readers: the heading over the flowers says it to everyone else. */
  readonly label: string;
  /** Null while none is given. */
  readonly value: number | null;
  readonly onChange: (value: number) => void;
  readonly on?: "night" | "paper" | undefined;
  /** What one and five mean, until one is pressed. */
  readonly helpText?: string | undefined;
  readonly errorText?: string | undefined;
  readonly className?: string;
  /** "<testID>-<n>" on each flower. */
  readonly testID?: string | undefined;
}

const FLOWER = cn(
  "min-h-11 min-w-11 max-w-14 flex-1 items-center justify-center rounded-full",
  "active:opacity-80 web:cursor-pointer",
  focusRingStyles,
);

/**
 * Five marigolds to press, the answer to "How did we do?" (App-After): those up to the one that is pressed are in colour,
 * and how many that is stands under them in words.
 *
 *   <RatingInput label="How did we do?" on="paper" value={rating} onChange={setRating} />
 */
export function RatingInput(props: RatingInputProps) {
  const { label, value, onChange, on = "night", className, testID } = props;
  const id = useId();
  const choose = useUnsavedField(value, onChange);
  const arrowKeys = useArrowKeys("radio");
  const { helpText, errorText } = props;
  const given = value === null ? helpText : uiCopy.rating.given(value, RATING_MAX);
  return (
    <View className={cn("gap-2", className)} testID={testID}>
      <View
        role="radiogroup"
        accessibilityLabel={requiredLabel(label, true)}
        className="flex-row gap-3"
        {...arrowKeys}
      >
        {FLOWERS.map((flower) => (
          <Pressable
            key={flower}
            role="radio"
            aria-checked={flower === value}
            accessibilityLabel={uiCopy.rating.given(flower, RATING_MAX)}
            onPress={() => choose(flower)}
            className={FLOWER}
            testID={testID ? `${testID}-${flower}` : undefined}
          >
            <RatingFlower isGiven={value !== null && flower <= value} on={on} />
          </Pressable>
        ))}
      </View>
      <FieldMessage
        id={`${id}-message`}
        text={errorText ?? given}
        isError={errorText !== undefined}
        isHidden={false}
      />
    </View>
  );
}
