import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import {
  BarStep,
  HorizontalStep,
  InlineStep,
  RuleStep,
  VerticalStep,
  type StepView,
} from "./stepper-step";
import {
  stepperStyles,
  type StepConnectorState,
  type StepState,
  type StepperOrientation,
} from "./stepper.styles";

export interface StepperStep {
  /** Stable identity (the status or record id); also names the step's testID. */
  readonly key: string;
  readonly label: string;
  /** A second line under the label: a date, an owner, a due date ("Due 12 Dec 2026"). */
  readonly detail?: string | undefined;
  /**
   * Overrides the state `current` gives this step, for sequences that do not finish in order (booking
   * milestones where a later one is done first, or an overdue one that needs the person now).
   */
  readonly state?: StepState | undefined;
  /** Vertical only: anything under the label, such as an amount, a status chip or the step's actions. */
  readonly content?: ReactNode;
}

/** The words a screen reader adds after each label; defaults to uiCopy.stepper. */
export interface StepperStateLabels {
  readonly done: string;
  readonly current: string;
  readonly upcoming: string;
}

export interface StepperProps extends Omit<ViewProps, "children"> {
  readonly steps: ReadonlyArray<StepperStep>;
  /**
   * The index of the current step: earlier steps are done and later ones upcoming. `steps.length` (or
   * more) means every step is done; -1 means none has started.
   */
  readonly current: number;
  /**
   * `horizontal` (the default) for a status strip, `vertical` for a timeline with details and content,
   * `inline` for the numbered steps over a form, `bars` for a record's progress on its card in a list, `rules` for a
   * job of a few pages, across the whole of it (AGuestImport).
   */
  readonly orientation?: StepperOrientation | undefined;
  readonly stateLabels?: Partial<StepperStateLabels> | undefined;
  /** `bars` and `rules` only: false where the names have no room, as on a phone; they are still read. */
  readonly hasLabels?: boolean | undefined;
  /** `bars` only, on an ivory card: where it stands now is filled, as ivory has no gold line. */
  readonly isNowFilled?: boolean | undefined;
  readonly className?: string;
}

/** Each step's state: its own override, else done before `current`, current at it, upcoming after. */
export function stepStates(
  steps: ReadonlyArray<Pick<StepperStep, "state">>,
  current: number,
): StepState[] {
  const at = Math.floor(current);
  return steps.map((step, index) => {
    if (step.state) return step.state;
    if (index < at) return "done";
    return index === at ? "current" : "upcoming";
  });
}

function connector(state: StepState | undefined): StepConnectorState {
  if (state === undefined) return "none";
  return state === "done" ? "done" : "pending";
}

function stepViews(
  steps: ReadonlyArray<StepperStep>,
  current: number,
  words: StepperStateLabels,
  { testID, ...look }: Pick<StepView, "testID" | "isLabelled" | "isNowFilled">,
): StepView[] {
  const states = stepStates(steps, current);
  return steps.map((step, index) => {
    const state = states[index] ?? "upcoming";
    const spoken = [step.label, words[state], step.detail].filter(Boolean).join(", ");
    return {
      key: step.key,
      number: index + 1,
      label: step.label,
      detail: step.detail,
      content: step.content,
      state,
      stateWord: words[state],
      spoken,
      before: index === 0 ? "none" : connector(states[index - 1]),
      after: index === steps.length - 1 ? "none" : connector(state),
      isLast: index === steps.length - 1,
      ...look,
      testID: testID ? `${testID}-step-${step.key}` : undefined,
    };
  });
}

const STEP = {
  horizontal: HorizontalStep,
  vertical: VerticalStep,
  inline: InlineStep,
  bars: BarStep,
  rules: RuleStep,
} as const;

/**
 * The status stepper of enquiries and requests (submitted → checking → available → proposal shared →
 * decision): done steps brown with a tick, the current step gold, the rest a line. Each step reads as one element,
 * "Checking, done" or "Proposal shared, current step"; the colour never carries the state alone.
 *
 *   <Stepper
 *     current={3}
 *     steps={[
 *       { key: "submitted", label: "Submitted" },
 *       { key: "checking", label: "Checking" },
 *       { key: "available", label: "Available" },
 *       { key: "proposal", label: "Proposal shared", detail: "Today" },
 *       { key: "decision", label: "Your decision" },
 *     ]}
 *   />
 *   <Stepper orientation="vertical" current={1} steps={milestones} />
 *   <Stepper orientation="bars" current={2} steps={enquirySteps} hasLabels={isDesk} />
 *   <Stepper orientation="rules" current={1} steps={importSteps} hasLabels={!isPhone} />
 *   <Stepper orientation="inline" current={1} steps={[{ key: "password", label: "Password" }, …]} />
 */
export function Stepper({
  steps,
  current,
  orientation = "horizontal",
  stateLabels,
  hasLabels = true,
  isNowFilled = false,
  className,
  testID,
  ...rest
}: StepperProps) {
  const words: StepperStateLabels = { ...uiCopy.stepper, ...stateLabels };
  const views = stepViews(steps, current, words, {
    testID,
    isLabelled: hasLabels,
    isNowFilled,
  });
  const Step = STEP[orientation];
  return (
    <View
      accessibilityRole="list"
      className={cn(stepperStyles({ orientation }), className)}
      testID={testID}
      {...rest}
    >
      {views.map((view) => (
        <Step key={view.key} step={view} />
      ))}
    </View>
  );
}
