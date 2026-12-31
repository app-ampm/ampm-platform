import { useId } from "react";
import { Pressable, View } from "react-native";

import { RATING_MAX } from "@ampm/core";

import { uiCopy } from "../../copy";
import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { variants } from "../../lib/variants";
import { FieldMessage, requiredLabel } from "../input/input.parts";
import { Text } from "../text";

/** What there is to give: 1 to 5. */
const RATINGS = Array.from({ length: RATING_MAX }, (_, index) => index + 1);

export interface RatingInputProps {
  /** What is rated, for screen readers: the heading over the boxes says it to everyone else. */
  readonly label: string;
  /** Null while none is given. */
  readonly value: number | null;
  readonly onChange: (value: number) => void;
  /** What one and five mean, until one is pressed. */
  readonly helpText?: string | undefined;
  readonly errorText?: string | undefined;
  readonly className?: string;
  /** "<testID>-<n>" on each box. */
  readonly testID?: string | undefined;
}

const boxStyles = variants(
  cn(
    "min-h-14 min-w-11 flex-1 items-center justify-center rounded border md:min-h-18",
    "active:opacity-80 web:cursor-pointer",
    focusRingStyles,
  ),
  {
    variants: {
      chosen: { true: "border-brand bg-highlight", false: "border-strong web:hover:border-brand" },
    },
  },
);

/**
 * Five boxes to press, one to five, the answer to "How did we do?" (AFeedback). The chosen one is brown with a gold
 * edge, and how many that is stands under them in words.
 *
 *   <RatingInput label="How did we do?" value={rating} onChange={setRating} />
 */
export function RatingInput(props: RatingInputProps) {
  const { label, value, onChange, className, testID } = props;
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
        className="flex-row gap-2"
        {...arrowKeys}
      >
        {RATINGS.map((rating) => (
          <Pressable
            key={rating}
            role="radio"
            aria-checked={rating === value}
            accessibilityLabel={uiCopy.rating.given(rating, RATING_MAX)}
            onPress={() => choose(rating)}
            className={boxStyles({ chosen: rating === value })}
            testID={testID ? `${testID}-${rating}` : undefined}
          >
            <Text
              variant="heading"
              accessibilityRole="none"
              tone={rating === value ? "inherit" : "primary"}
              className={rating === value ? "text-highlight-ink" : ""}
            >
              {String(rating)}
            </Text>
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
