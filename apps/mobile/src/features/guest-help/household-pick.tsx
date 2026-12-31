import { useState } from "react";
import { Pressable, View } from "react-native";

import type { GuestHelpMaybe } from "@ampm/core";
import { cn, focusRingStyles, Icon, Stack, Text } from "@ampm/ui";

import { ChoiceRows } from "@/features/guest-calls/choice-rows";

import { FindHouseholdSheet } from "./find-household-sheet";
import { likeWords } from "./guest-help.format";

/** A household to choose, with what tells it apart from another of its name. */
export interface HouseholdChoice {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

interface AnotherProps {
  /** Whether any are over it: "Another household" says nothing under none. */
  readonly isAfterOthers: boolean;
  readonly onPress: () => void;
}

/** The way to one that isn't among them. */
function AnotherHousehold({ isAfterOthers, onPress }: AnotherProps) {
  const title = isAfterOthers ? "Another household" : "Look for their household";
  const detail = "Find it on the guest list";
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      className={cn(
        "min-h-15 flex-row items-center gap-3.5 border-t border-subtle py-2.5 active:opacity-70",
        focusRingStyles,
      )}
      testID="help-household-look"
    >
      <View className="w-5 items-center">
        <Icon name="search" size="sm" tone="accent" />
      </View>
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {title}
        </Text>
        <Text tone="muted" className="text-sm">
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

interface PickNoteProps {
  readonly isEmpty: boolean;
  readonly errorText: string | undefined;
}

/** What is wrong with the choice, or why there is none to make here. */
function PickNote({ isEmpty, errorText }: PickNoteProps) {
  return (
    <>
      {isEmpty ? (
        <Text tone="muted" className="text-sm">
          Nobody on the list has this number or this name.
        </Text>
      ) : null}
      {errorText ? (
        <Text tone="alert" role="alert" className="text-md">
          {errorText}
        </Text>
      ) : null}
    </>
  );
}

export interface HouseholdPickProps {
  readonly projectId: string;
  /** Those with this number, or with somebody of this name. */
  readonly maybe: readonly GuestHelpMaybe[];
  readonly value: HouseholdChoice | null;
  readonly onChange: (household: HouseholdChoice) => void;
  readonly errorText: string | undefined;
}

/**
 * Whose household somebody is (AGuestHelp): the ones it could be, and a search through the guest list. None is chosen
 * beforehand, because a wrong one shows a family's reply to a stranger.
 *
 *   <HouseholdPick projectId={projectId} maybe={item.maybe} value={household} onChange={choose} errorText={error} />
 */
export function HouseholdPick(props: HouseholdPickProps) {
  const { projectId, maybe, value, onChange, errorText } = props;
  const [isLooking, setIsLooking] = useState(false);
  const alike = maybe.map((one) => ({ id: one.id, name: one.name, detail: likeWords(one) }));
  const isAmong = value !== null && alike.some(({ id }) => id === value.id);
  const shown = value === null || isAmong ? alike : [value, ...alike];
  const choose = (id: string): void => {
    const household = shown.find((one) => one.id === id);
    if (household) onChange(household);
  };
  return (
    <Stack gap={2.5}>
      <ChoiceRows
        label="Which household are they from?"
        rows={shown.map(({ id, name, detail }) => ({
          value: id,
          title: name,
          detail,
          testID: `help-household-${id}`,
        }))}
        value={value?.id ?? null}
        onChange={choose}
        testID="help-household"
      >
        <AnotherHousehold isAfterOthers={shown.length > 0} onPress={() => setIsLooking(true)} />
      </ChoiceRows>
      <PickNote isEmpty={shown.length === 0} errorText={errorText} />
      <FindHouseholdSheet
        open={isLooking}
        onClose={() => setIsLooking(false)}
        projectId={projectId}
        onFound={onChange}
      />
    </Stack>
  );
}
