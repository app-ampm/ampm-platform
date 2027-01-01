import { capitalised, countWord, type DesignDetail, type DesignVersion } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { nextVersionNumber } from "@/features/shown-versions/version.format";

import { startLabel, type DesignAsking, type NextStep } from "./next-step";

/** What waits for AMPM of what the family wrote. */
export interface ToAnswer {
  /** Whose comment has waited longest, by first name. */
  readonly name: string;
  readonly count: number;
  readonly onAnswer: () => void;
}

export interface NextStepCardProps {
  readonly step: NextStep;
  readonly design: DesignDetail;
  readonly version: DesignVersion | null;
  readonly toAnswer: ToAnswer | undefined;
  readonly onAsk: (asking: DesignAsking) => void;
}

interface Words {
  readonly title: string;
  readonly text: string;
}

/** Why another version is the next step. */
function startWords({ design, version }: Pick<NextStepCardProps, "design" | "version">): Words {
  const next = `version ${nextVersionNumber(design)}`;
  switch (version?.status) {
    case undefined:
      return {
        title: "Nobody has started it yet",
        text: "Add the first version, then its pictures.",
      };
    case "revision_requested":
      return {
        title: "They asked for changes",
        text: `Make them in ${next}. The family sees it once you share it.`,
      };
    case "rejected":
      return {
        title: "They said no",
        text: `Show them something else in ${next}. The family sees it once you share it.`,
      };
    default:
      return {
        title: `It needs ${next}`,
        text: "The last one was taken back. The family sees the next once you share it.",
      };
  }
}

function wordsOf({ step, design, version, toAnswer }: NextStepCardProps): Words {
  if (step === "start") return startWords({ design, version });
  if (step === "share") {
    return {
      title: `Show them version ${version?.versionNumber ?? 1}`,
      text: "The family looks at it and answers. Nothing in it can change after that.",
    };
  }
  const count = toAnswer?.count ?? 1;
  return {
    title:
      count === 1
        ? "One comment waits for you"
        : `${capitalised(countWord(count))} comments wait for you`,
    text: `Answer ${count === 1 ? "it" : "them"} here. Version ${nextVersionNumber(design)} comes after, if they ask for one.`,
  };
}

/** The button that does it, and the family's question under it where both wait. */
function Buttons({ step, design, toAnswer, onAsk }: NextStepCardProps) {
  return (
    <>
      {step === "start" ? (
        <Button size="lg" fullWidth onPress={() => onAsk("start")} testID="design-start">
          {startLabel(design)}
        </Button>
      ) : null}
      {step === "share" ? (
        <Button size="lg" fullWidth onPress={() => onAsk("share")} testID="design-share">
          Share with the family
        </Button>
      ) : null}
      {toAnswer ? (
        <Button
          variant={step === "answer" ? "primary" : "secondary"}
          size="lg"
          fullWidth
          onPress={toAnswer.onAnswer}
          testID="design-answer-family"
        >
          {`Answer ${toAnswer.name}`}
        </Button>
      ) : null}
    </>
  );
}

/**
 * The one thing to do next about a design, on the page's ivory card (ADesignTeam's "Two comments wait for you").
 *
 *   <NextStepCard {...{ step, design, version, toAnswer }} onAsk={setAsking} />
 */
export function NextStepCard(props: NextStepCardProps) {
  const { title, text } = wordsOf(props);
  return (
    <Panel tone="ivory" title={title} testID="design-next">
      <Text className="pb-2 text-md">{text}</Text>
      <Buttons {...props} />
    </Panel>
  );
}
