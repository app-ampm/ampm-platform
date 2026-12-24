import { View } from "react-native";

import { useAskAboutBudget, useShareBudgetLines } from "@ampm/api-client";
import {
  indiaDay,
  MAX_BUDGET_LINES_AT_ONCE,
  sumBudget,
  type BudgetLineInternalView,
} from "@ampm/core";
import { Button, Callout, Checkbox, DateInput, Sheet, Stack, Text } from "@ampm/ui";

import { useAnswerDay } from "@/features/wedding-approvals/use-answer-day";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useTicked, type Ticked } from "@/features/weddings/use-ticked";

import { lineDetail, linesCount, priceText } from "./budget.format";
import { useAskedSize } from "./use-asked-size";

/** What is done with the lines that are ticked: put to the family for their yes, or only shown to them. */
export type LinesAct = "ask" | "show";

export interface LinesSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly act: LinesAct | null;
  /** The lines it can be done with. One alone is not chosen: it is the one meant. */
  readonly lines: readonly BudgetLineInternalView[];
  readonly onClose: () => void;
}

const NO_LINES: readonly string[] = [];

interface ChoicesProps {
  readonly lines: readonly BudgetLineInternalView[];
  readonly choice: Ticked<BudgetLineInternalView>;
}

function Choices({ lines, choice: { ticked, tick, isAll, tickAll } }: ChoicesProps) {
  return (
    <View className="gap-1">
      <Button variant="ghost" size="sm" onPress={tickAll} testID="budget-lines-all">
        {isAll ? "Untick them all" : "Tick them all"}
      </Button>
      {lines.map((line) => (
        <Checkbox
          key={line.id}
          checked={ticked.has(line.id)}
          onCheckedChange={(isOn) => tick(line.id, isOn)}
          label={line.title}
          accessibilityLabel={[line.title, lineDetail(line, "function")].filter(Boolean).join(", ")}
          description={[lineDetail(line, "function"), line.estimate && priceText(line.estimate)]
            .filter(Boolean)
            .join(". ")}
          testID={`budget-choose-${line.id}`}
        />
      ))}
    </View>
  );
}

const WORDS: Readonly<
  Record<LinesAct, { title: string; about: string; submit: (count: string) => string }>
> = {
  ask: {
    title: "Ask the family",
    about:
      "Everyone who approves for the family is asked to say yes to the planned amount, which locks it. They see the line from now on.",
    submit: (count) => `Ask about ${count}`,
  },
  show: {
    title: "Show the family",
    about:
      "They read what each line is for and its planned amount, and nothing of what it costs AMPM. They aren’t asked to approve it yet.",
    submit: (count) => `Show ${count}`,
  },
};

/** Sends what the sheet is for, and says how it went. */
function useAct({ projectId, onClose }: Pick<LinesSheetProps, "projectId" | "onClose">) {
  const ask = useAskAboutBudget(projectId);
  const share = useShareBudgetLines(projectId);
  const change = useSheetChange(onClose);
  return {
    isPending: ask.isPending || share.isPending,
    send: (act: LinesAct, lineIds: string[], answerBy: string | undefined): void => {
      const count = linesCount(lineIds.length);
      if (act === "show") {
        const said = { title: `The family sees ${count} more`, tone: "success" } as const;
        return change(share, { lineIds, clientVisible: true }, () => said);
      }
      const said = { title: `The family is asked about ${count}`, tone: "success" } as const;
      change(ask, { lineIds, ...(answerBy ? { answerBy } : {}) }, () => said);
    },
  };
}

/** What the ticked lines come to, over the button; at least one is ticked. */
function chosenWords(chosen: readonly BudgetLineInternalView[]): string {
  const { planned } = sumBudget(chosen);
  const [first, ...others] = chosen;
  const isOne = first !== undefined && others.length === 0;
  const what = isOne ? first.title : linesCount(chosen.length);
  const sum = planned.minor > 0 ? `, ${priceText(planned)}${isOne ? "" : " in all"}` : "";
  return `${what}${sum}.`;
}

/** The lines, the day, and the button that sends both. */
function useLinesSheet({ projectId, act, lines, onClose }: LinesSheetProps) {
  const isOpen = act !== null;
  const shown = useLast(act) ?? "ask";
  const choice = useTicked(lines, isOpen, MAX_BUDGET_LINES_AT_ONCE);
  const answerDay = useAnswerDay(isOpen);
  const { send, isPending } = useAct({ projectId, onClose });
  const lineIds = choice.chosen.map(({ id }) => id);
  const size = useAskedSize(projectId, act === "ask" ? lineIds : NO_LINES);
  const submit = (): void => {
    if (isPending || lineIds.length === 0 || size?.isBlocked) return;
    if (shown === "ask" && !answerDay.isFine()) return;
    send(shown, lineIds, answerDay.day || undefined);
  };
  return { isOpen, shown, choice, answerDay, size, isPending, submit };
}

function SizeNote({ size }: Pick<ReturnType<typeof useLinesSheet>, "size">) {
  if (!size) return null;
  const kind = size.isBlocked ? "warning" : "info";
  return (
    <Callout kind={kind} title={size.title} testID="budget-asked-size">
      {size.text}
    </Callout>
  );
}

/** The button's words: what it does, or what stands in its way. */
function submitLabel({ shown, choice, size }: ReturnType<typeof useLinesSheet>): string {
  if (choice.chosen.length === 0) return "Tick a line first";
  if (size?.isBlocked) return "A Super Admin asks this one";
  return WORDS[shown].submit(choice.isAlone ? "it" : linesCount(choice.chosen.length));
}

function AnswerDay({ day, setDay, errorText }: ReturnType<typeof useAnswerDay>) {
  return (
    <DateInput
      label="Answer wanted by"
      value={day}
      onChange={setDay}
      earliest={indiaDay(new Date())}
      helpText="Leave it empty to give them the usual time."
      errorText={errorText}
      testID="budget-answer-by"
    />
  );
}

/**
 * Put lines of the budget to the family for their yes, or only show them (TW-36, D-322): all at once, or the
 * one whose page it is opened from. It says beforehand that a change is a large one, or a Super Admin's to ask
 * (D-327).
 *
 *   <LinesSheet projectId={wedding.id} act={act} lines={askable} onClose={close} />
 */
export function LinesSheet(props: LinesSheetProps) {
  const form = useLinesSheet(props);
  const { isOpen, shown, choice, answerDay, size, isPending, submit } = form;
  const { chosen, isAlone } = choice;
  const isNone = chosen.length === 0;
  const words = WORDS[shown];
  return (
    <Sheet
      open={isOpen}
      onClose={props.onClose}
      title={words.title}
      footer={
        <Button
          variant="highlight"
          fullWidth
          icon={shown === "ask" ? "send" : "eye"}
          disabled={isNone || size?.isBlocked}
          loading={isPending}
          onPress={submit}
          testID="budget-lines-send"
        >
          {submitLabel(form)}
        </Button>
      }
      testID="budget-lines-sheet"
    >
      <Stack gap={4}>
        <Text>{words.about}</Text>
        {isAlone ? null : <Choices lines={props.lines} choice={choice} />}
        {isNone ? null : <Text weight="bold">{chosenWords(chosen)}</Text>}
        <SizeNote size={size} />
        {shown === "ask" ? <AnswerDay {...answerDay} /> : null}
      </Stack>
    </Sheet>
  );
}
