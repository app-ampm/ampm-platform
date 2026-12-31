import { useState } from "react";
import { Pressable, View } from "react-native";

import type { GuestHelpMaybe } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, Stack, Text, useArrowKeys } from "@ampm/ui";

import { FindHouseholdSheet } from "./find-household-sheet";
import { likeWords } from "./guest-help.format";

const QUESTION = "Whose household is this?";

/** A household to choose, with what tells it apart from another of its name. */
export interface HouseholdChoice {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

interface HouseholdRowProps {
  readonly household: HouseholdChoice;
  readonly isChosen: boolean;
  readonly onPress: () => void;
}

function HouseholdRow({ household: { id, name, detail }, isChosen, onPress }: HouseholdRowProps) {
  return (
    <Pressable
      role="radio"
      aria-checked={isChosen}
      accessibilityLabel={`${name}, ${detail}`}
      onPress={onPress}
      className={cn(
        "min-h-12.5 flex-row items-center gap-3 rounded px-4 py-3",
        isChosen ? "on-peacock bg-surface" : "on-night bg-surface-inset",
        focusRingStyles,
      )}
      testID={`help-household-${id}`}
    >
      <View className="min-w-0 flex-1">
        <Text weight="bold">{name}</Text>
        <Text tone="muted" className="text-md">
          {detail}
        </Text>
      </View>
      {isChosen ? <Icon name="check" /> : null}
    </Pressable>
  );
}

interface ChoicesProps {
  readonly households: readonly HouseholdChoice[];
  readonly value: HouseholdChoice | null;
  readonly onChange: (household: HouseholdChoice) => void;
}

function Choices({ households, value, onChange }: ChoicesProps) {
  const arrowKeys = useArrowKeys("radio");
  if (households.length === 0) {
    return <Text tone="muted">Nobody on the list has this number or this name.</Text>;
  }
  return (
    <View role="radiogroup" aria-label={QUESTION} className="gap-2" {...arrowKeys}>
      {households.map((household) => (
        <HouseholdRow
          key={household.id}
          household={household}
          isChosen={household.id === value?.id}
          onPress={() => onChange(household)}
        />
      ))}
    </View>
  );
}

export interface HouseholdPickProps extends Omit<ChoicesProps, "households"> {
  readonly projectId: string;
  /** Those with this number, or with somebody of this name. */
  readonly maybe: readonly GuestHelpMaybe[];
  readonly errorText: string | undefined;
}

/**
 * Whose household somebody is: the ones it could be, and a search through the guest list. None is chosen beforehand,
 * because a wrong one shows a family's reply to a stranger.
 *
 *   <HouseholdPick projectId={projectId} maybe={item.maybe} value={household} onChange={choose} errorText={error} />
 */
export function HouseholdPick(props: HouseholdPickProps) {
  const { projectId, maybe, value, onChange, errorText } = props;
  const [isLooking, setIsLooking] = useState(false);
  const alike = maybe.map((one) => ({ id: one.id, name: one.name, detail: likeWords(one) }));
  const isAmong = value !== null && alike.some(({ id }) => id === value.id);
  const shown = value === null || isAmong ? alike : [value, ...alike];
  return (
    <Stack gap={2.5} testID="help-household">
      <Text weight="bold">{QUESTION}</Text>
      <Choices households={shown} value={value} onChange={onChange} />
      <Button
        variant="secondary"
        size="sm"
        icon="search"
        onPress={() => setIsLooking(true)}
        className="self-start"
        testID="help-household-look"
      >
        Look in the guest list
      </Button>
      {errorText ? (
        <Text tone="alert" role="alert" className="text-md">
          {errorText}
        </Text>
      ) : null}
      <FindHouseholdSheet
        open={isLooking}
        onClose={() => setIsLooking(false)}
        projectId={projectId}
        onFound={onChange}
      />
    </Stack>
  );
}
