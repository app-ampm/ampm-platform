import { Button, FactList, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { CheckOfFunction } from "./exception-form";
import { exceptionFacts } from "./readiness.format";

export interface ExceptionCardsProps {
  readonly asked: readonly CheckOfFunction[];
  readonly onAnswer: (target: CheckOfFunction) => void;
  readonly now: Date;
}

/**
 * What waits for a Super Admin's answer, over everything else on the page (Admin-Readiness, D-402). The first is the
 * page's ivory card; another waits on a plain one under it.
 *
 *   <ExceptionCards asked={askedFor(functions)} onAnswer={answer} now={new Date()} />
 */
export function ExceptionCards({ asked, onAnswer, now }: ExceptionCardsProps) {
  const isPhone = !useLayoutAt("md");
  return asked.map((target, index) => {
    const { check, function: fn } = target;
    const who = check.exception?.askedBy ?? "Somebody";
    const isFirst = index === 0;
    return (
      <Panel
        key={check.id}
        tone={isFirst ? "ivory" : "night"}
        title={`${who} asks for an exception`}
        testID={`exception-${check.id}`}
      >
        <Text className="text-md">
          {`The ${fn.name} can’t go live without this check unless you allow it.`}
        </Text>
        <FactList items={exceptionFacts(target, now)} />
        <Button
          variant={isFirst ? "ink" : "secondary"}
          size={isPhone ? "lg" : "md"}
          fullWidth
          className="mt-1.5"
          onPress={() => onAnswer(target)}
          testID={`exception-${check.id}-answer`}
        >
          Answer
        </Button>
      </Panel>
    );
  });
}

/**
 * The way round a check that can't be done in time (AReady's "Go ahead without one?"): asking a Super Admin.
 *
 *   <AskException onAsk={() => open({ sheet: "ask", target: checks })} />
 */
export function AskException({ onAsk }: { readonly onAsk: () => void }) {
  return (
    <Panel tone="ivory" title="Go ahead without one?" testID="exception-ask-card">
      <Text className="text-md">
        Say why, what covers for it, and until when. A Super Admin says yes or no.
      </Text>
      <Button
        variant="ink"
        size="lg"
        fullWidth
        className="mt-1.5"
        onPress={onAsk}
        testID="exception-ask-open"
      >
        Ask for an exception
      </Button>
    </Panel>
  );
}
