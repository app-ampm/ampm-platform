import { View } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { Icon, type IconName } from "../icon";
import { useLayoutAt } from "../layout/use-layout-at";
import type { StepState } from "../stepper";
import { Text } from "../text";

export interface BookingStep {
  readonly key: string;
  readonly label: string;
  /** What it is, in a sentence. */
  readonly detail?: string | undefined;
  readonly state: StepState;
  /** "11 January", "By 22 January". */
  readonly day?: string | undefined;
  /** Whose it is, or that it is done: "Yours to do", "The hotel does this", "Done". */
  readonly who: string;
  /** The reader's own to do: said in gold until it is done. */
  readonly isYours?: boolean | undefined;
  /** What the time after it holds, along a dashed line: "Nothing for you to do from February to October." */
  readonly quietAfter?: string | undefined;
}

export interface BookingStepsProps {
  readonly steps: readonly BookingStep[];
  /** Where it all leads: "19 November, your first night". */
  readonly end?: { readonly label: string; readonly icon: IconName } | undefined;
  readonly testID?: string | undefined;
}

const MARK: Record<StepState, string> = {
  done: "border-waiting bg-waiting",
  current: "border-brand bg-brand",
  upcoming: "border-strong",
};

/** A tick once it is done, else its number: on gold for the one to do now. */
function Mark({ state, number }: { readonly state: StepState; readonly number: number }) {
  return (
    <View className={cn("h-9 w-9 items-center justify-center rounded-full border", MARK[state])}>
      {state === "done" ? (
        <Icon name="check" size="sm" tone="accent" />
      ) : (
        <Text
          weight="bold"
          tone="inherit"
          className={cn("text-sm", state === "current" ? "text-brand-ink" : "text-body")}
          maxFontSizeMultiplier={1.3}
        >
          {String(number)}
        </Text>
      )}
    </View>
  );
}

/** The day and whose it is: at the end of the row at a desk, under the words on a phone. */
function WhenAndWho({ step }: { readonly step: BookingStep }) {
  const { day, who, state, isYours = false } = step;
  const isRow = !useLayoutAt("md");
  const isOpen = isYours && state !== "done";
  const isNow = isOpen && state === "current";
  return (
    <View className="flex-row flex-wrap gap-x-1.5 pt-1 md:flex-col md:items-end md:pt-1.5">
      {day ? (
        <Text weight="semibold" tone={isNow ? "accent" : "primary"} className="text-sm">
          {isRow ? `${day},` : day}
        </Text>
      ) : null}
      <Text tone={isOpen ? "accent" : "muted"} className="text-sm md:text-xs">
        {who}
      </Text>
    </View>
  );
}

interface StepRowProps {
  readonly step: BookingStep;
  readonly number: number;
  readonly isLast: boolean;
}

function StepRow({ step, number, isLast }: StepRowProps) {
  const { label, detail, state, day, who } = step;
  const stateWord = uiCopy.stepper[state];
  const spoken = [label, stateWord, day, state === "done" ? null : who, detail].filter(Boolean);
  return (
    <View role="listitem" className="flex-row gap-4 md:gap-6">
      <View aria-hidden className="items-center">
        <Mark state={state} number={number} />
        {isLast ? null : (
          <View className={cn("w-px flex-1", state === "done" ? "bg-accent" : "bg-strong")} />
        )}
      </View>
      <View
        accessible
        accessibilityLabel={spoken.join(", ")}
        className={cn(
          "min-w-0 flex-1 md:flex-row md:justify-between md:gap-6",
          !isLast && "pb-7.5",
        )}
      >
        <View className="min-w-0 md:flex-1">
          <Text variant="heading" accessibilityRole="none" className="text-2xl md:text-3xl">
            {label}
          </Text>
          <Text className="native:hidden web:sr-only">{`, ${stateWord}`}</Text>
          {detail ? <Text className="pt-1 text-md">{detail}</Text> : null}
        </View>
        <WhenAndWho step={step} />
      </View>
    </View>
  );
}

/** A long stretch between two steps, along a dashed line. */
function Quiet({ children }: { readonly children: string }) {
  return (
    <View role="listitem" className="flex-row gap-4 md:gap-6">
      <View aria-hidden className="w-9 items-center">
        <View className="w-0 flex-1 border-l border-dashed border-strong" />
      </View>
      <Text tone="muted" className="flex-1 pb-7.5 pt-1 text-sm">
        {children}
      </Text>
    </View>
  );
}

function End({ label, icon }: NonNullable<BookingStepsProps["end"]>) {
  return (
    <View role="listitem" className="flex-row items-center gap-4 md:gap-6">
      <View
        aria-hidden
        className="h-9 w-9 items-center justify-center rounded-xs border border-brand"
      >
        <Icon name={icon} size="sm" tone="accent" />
      </View>
      <Text variant="heading" accessibilityRole="none" className="flex-1 text-2xl md:text-3xl">
        {label}
      </Text>
    </View>
  );
}

/**
 * A booking step by step (ABooking): a tick for what is done, gold for what is next, each with its day and whose it
 * is, a dashed line where nothing happens for a while, and what it all leads to.
 *
 *   <BookingSteps
 *     steps={[{ key: "sign", label: "Contract signed", state: "current", day: "By 22 January", who: "Yours to do", isYours: true }]}
 *     end={{ label: "19 November, your first night", icon: "bed" }}
 *   />
 */
export function BookingSteps({ steps, end, testID }: BookingStepsProps) {
  return (
    <View role="list" testID={testID}>
      {steps.map((step, index) => (
        <View key={step.key} role="presentation" testID={testID && `${testID}-${step.key}`}>
          <StepRow
            step={step}
            number={index + 1}
            isLast={!end && !step.quietAfter && index === steps.length - 1}
          />
          {step.quietAfter ? <Quiet>{step.quietAfter}</Quiet> : null}
        </View>
      ))}
      {end ? <End {...end} /> : null}
    </View>
  );
}
