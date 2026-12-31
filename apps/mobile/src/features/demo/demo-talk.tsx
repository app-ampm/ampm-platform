import { clientAmount, type DemoContactKind, type PlanPublicView } from "@ampm/core";
import { Button, formatMoney, Row } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { termWords } from "../portal/portal.format";
import { useOnlyPlan } from "./use-only-plan";

/** " Every hotel is ₹50,000 for a month.", from the plan AMPM sells today; nothing while that is not one plan. */
function costLine(plan: PlanPublicView | undefined): string {
  if (!plan) return "";
  const price = formatMoney(clientAmount(plan.price.minor, plan.price.currency)).text;
  return ` Every hotel costs ${price}${plan.termDays === null ? "" : ` for ${termWords(plan.termDays)}`}.`;
}

/** The call to talk it over, and the question instead (Flow 1's call, 15 to 20 minutes), with what the real thing costs. */
export function DemoTalk({ onAsk }: { readonly onAsk: (kind: DemoContactKind) => void }) {
  return (
    <NotePanel
      icon="message"
      title="Like what you see?"
      text={`Fifteen minutes on Zoom with someone at AMPM, about your wedding and these hotels.${costLine(useOnlyPlan())}`}
      testID="demo-talk"
    >
      <Row gap={4} align="center" wrap>
        <Button variant="secondary" size="lg" onPress={() => onAsk("call")} testID="demo-talk-call">
          Book a Zoom call
        </Button>
        <Button variant="link" onPress={() => onAsk("question")} testID="demo-talk-question">
          Ask a question
        </Button>
      </Row>
    </NotePanel>
  );
}
