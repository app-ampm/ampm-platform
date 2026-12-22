import { useState } from "react";
import { Pressable, View } from "react-native";

import { formatDayRange, indiaDay, isIsoDate } from "@ampm/core";
import {
  Button,
  Card,
  cn,
  Columns,
  DateInput,
  FilterChip,
  focusRingStyles,
  Grid,
  Icon,
  Input,
  Row,
  Sheet,
  Stack,
  Text,
  Toggle,
} from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { FUNCTION_NAMES } from "./assistance-request.form";
import type { AssistanceRequestForm } from "./use-assistance-request";

export interface RequestFormProps {
  readonly form: AssistanceRequestForm;
}

export interface AddHotelsProps extends RequestFormProps {
  /** Opens the list of hotels, to ask more than one; left out while the list is already open. */
  readonly onAddHotels: (() => void) | undefined;
}

function FirstNight({ form: { draft, update, errors } }: RequestFormProps) {
  return (
    <DateInput
      label="First night"
      value={draft.dateFrom}
      onChange={(value) => update("dateFrom", value)}
      earliest={indiaDay(new Date())}
      errorText={errors.dateFrom}
      required
      testID="request-first-night"
    />
  );
}

function LastNight({ form: { draft, update, errors } }: RequestFormProps) {
  return (
    <DateInput
      label="Last night"
      value={draft.dateTo}
      onChange={(value) => update("dateTo", value)}
      earliest={draft.dateFrom}
      opensAt={draft.dateFrom}
      errorText={errors.dateTo}
      required
      testID="request-last-night"
    />
  );
}

interface DatesSheetProps extends RequestFormProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The two nights. They go onto the request as they are chosen, so Done only closes it. */
function DatesSheet({ form, open, onClose }: DatesSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Your dates" asksBeforeClosing={false}>
      <Stack gap={4}>
        <FirstNight form={form} />
        <LastNight form={form} />
        <Button fullWidth onPress={onClose} testID="request-dates-done">
          Done
        </Button>
      </Stack>
    </Sheet>
  );
}

/**
 * The dates as a row of the phone's card, "12–14 Feb 2027"; pressing it opens the two nights. What is
 * wrong with them is said under the row too, since they may come filled in from an older request.
 */
function DatesRow({ form }: RequestFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { draft, errors } = form;
  const mistake = errors.dateFrom ?? errors.dateTo;
  const isSet = isIsoDate(draft.dateFrom) && isIsoDate(draft.dateTo) && !mistake;
  const value = isSet ? formatDayRange(draft.dateFrom, draft.dateTo) : "Choose";
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dates: ${value}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(true)}
        className={cn(
          "min-h-12 flex-row items-center justify-between gap-3 rounded-sm",
          focusRingStyles,
        )}
        testID="request-dates"
      >
        <Text weight="bold" className="text-md">
          Dates
        </Text>
        <Row gap={1.5} align="center">
          <Text weight="extrabold" tone={isSet ? "primary" : "accent"} className="tabular-nums">
            {value}
          </Text>
          <Icon name="chevron-right" size="sm" tone="muted" />
        </Row>
      </Pressable>
      {mistake && !isOpen ? (
        <Text tone="alert" className="pb-2 text-sm" testID="request-dates-mistake">
          {mistake}
        </Text>
      ) : null}
      <DatesSheet form={form} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

interface CountFieldProps extends RequestFormProps {
  readonly isWide: boolean;
}

/** A field at a desk, a ruled row of the card on a phone. */
const fieldLook = (isWide: boolean) =>
  isWide
    ? ({ look: "field" } as const)
    : ({ look: "row", className: "gap-0 border-t border-subtle" } as const);

function GuestsField({ form: { draft, update }, isWide }: CountFieldProps) {
  return (
    <Input
      {...fieldLook(isWide)}
      label="Guests"
      value={draft.guests}
      onChangeText={(value) => update("guests", value)}
      placeholder="e.g. 300"
      keyboardType="number-pad"
      required={isWide}
      testID="request-guests"
    />
  );
}

function RoomsField({ form: { draft, update, errors }, isWide }: CountFieldProps) {
  return (
    <Input
      {...fieldLook(isWide)}
      label="Rooms"
      value={draft.rooms}
      onChangeText={(value) => update("rooms", value)}
      placeholder="If you know"
      keyboardType="number-pad"
      maxLength={4}
      errorText={errors.rooms}
      testID="request-rooms"
    />
  );
}

/** The functions with a colour of their own, each on or off. */
function FunctionChoices({ form }: RequestFormProps) {
  return (
    <Row gap={2} wrap>
      {FUNCTION_NAMES.map(({ key, name }) => (
        <FilterChip
          key={key}
          kind="filter"
          of={key}
          label={name}
          selected={form.state.functions.includes(key)}
          onPress={() => form.toggleFunction(key)}
          testID={`request-function-${key}`}
        />
      ))}
    </Row>
  );
}

/** Anything the hotel should answer: a card of its own on a phone, the wedding card's last field at a desk. */
function QuestionField({
  form: { draft, update },
  isWide,
}: RequestFormProps & { readonly isWide: boolean }) {
  return (
    <Input
      label={isWide ? "Anything we should ask them?" : "Anything to ask them?"}
      value={draft.notes}
      onChangeText={(value) => update("notes", value)}
      placeholder="e.g. Is the lawn free on the 13th? Two guests use wheelchairs."
      multiline
      maxLength={4000}
      testID="request-question"
    />
  );
}

const IN_TWOS = { base: 2, md: 2, lg: 2 } as const;

/** When, how many and how many rooms: a row each on a phone, side by side under a heading at a desk. */
function StayFields({ form }: RequestFormProps) {
  const { isWide } = useWindowClass();
  if (!isWide)
    return (
      <>
        <DatesRow form={form} />
        <GuestsField form={form} isWide={false} />
        <RoomsField form={form} isWide={false} />
      </>
    );
  return (
    <>
      <Text variant="heading" accessibilityRole="header" className="text-2xl">
        Your wedding
      </Text>
      {/* The dates take more of the row, as on the board: a day stands beside its calendar's button. */}
      <Columns at="xl" ratios={[3, 2]} gap={3}>
        <Grid columns={IN_TWOS} gap={3}>
          <FirstNight form={form} />
          <LastNight form={form} />
        </Grid>
        <Grid columns={IN_TWOS} gap={3}>
          <GuestsField form={form} isWide />
          <RoomsField form={form} isWide />
        </Grid>
      </Columns>
    </>
  );
}

/**
 * The wedding as the hotel needs it (App-AskHotel, Portal-Ask): the dates, how many are coming and how
 * many rooms, whether the dates can move, the functions held there, and what to ask.
 */
export function RequestWeddingCard({ form }: RequestFormProps) {
  const { isWide } = useWindowClass();
  return (
    <>
      <Card
        tone="paper"
        className="p-4 md:gap-4 md:px-7 md:pb-6 md:pt-5.5"
        testID="request-wedding"
      >
        <StayFields form={form} />
        <Toggle
          label="We can move by a few days"
          description={isWide ? "Hotels say yes more often when you can" : undefined}
          value={form.draft.datesFlexible}
          onValueChange={(value) => form.update("datesFlexible", value)}
          className="border-t border-subtle py-1.5 md:py-3"
          testID="request-flexible"
        />
        <View className="gap-2 pt-1.5 md:gap-2.5 md:pt-0">
          <Text weight="extrabold" accessibilityRole="header" className="text-md md:text-base">
            {isWide ? "Which functions happen there?" : "What happens there?"}
          </Text>
          <FunctionChoices form={form} />
        </View>
        {isWide ? <QuestionField form={form} isWide /> : null}
      </Card>
      {isWide ? null : (
        <Card tone="paper" className="p-4">
          <QuestionField form={form} isWide={false} />
        </Card>
      )}
    </>
  );
}
