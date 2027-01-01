import { useGuestHeadcount } from "@ampm/api-client";
import type { FunctionHeadcount } from "@ampm/core";
import { Button } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { FunctionGiven } from "@/features/given-numbers/function-given";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsHref } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

type Answers = Pick<FunctionHeadcount, "invited" | "coming" | "notComing" | "maybe" | "noReply">;

const answerRows = ({ invited, coming, notComing, maybe, noReply }: Answers) => [
  { key: "coming", label: "Coming", value: String(coming), detail: `Of ${invited} asked` },
  { key: "not-coming", label: "Can’t come", value: String(notComing) },
  { key: "maybe", label: "Maybe", value: String(maybe) },
  { key: "no-reply", label: "To answer", value: String(noReply) },
];

export interface FunctionComingPanelProps {
  readonly projectId: string;
  readonly functionId: string;
}

/**
 * How many come to one function, on its own page: the same numbers as the headcount (AC-11.6). Nothing for whoever may
 * not read them, while the guest list is off, and until somebody is asked to it.
 *
 *   <FunctionComingPanel projectId={wedding.id} functionId={fn.id} />
 */
export function FunctionComingPanel({ projectId, functionId }: FunctionComingPanelProps) {
  const link = usePageLink();
  const { replies } = useGuestPermissions();
  const { data } = useGuestHeadcount(projectId, { enabled: replies.canRead });
  const fn = data?.functions.find(({ id }) => id === functionId);
  if (!fn || fn.invited === 0) return null;
  return (
    <Panel
      title="Who comes"
      trailing={
        <Button
          variant="link"
          size="sm"
          {...link(guestsHref(projectId, { functionId }))}
          accessibilityLabel={`The guests asked to ${fn.name}`}
          testID="function-guests-link"
        >
          Guest list
        </Button>
      }
      testID="function-coming"
    >
      <FactRows
        isNarrow
        // What the hotel was told begins with a rule of its own.
        className="border-b-0"
        items={answerRows(fn)}
      />
      <FunctionGiven projectId={projectId} functionId={functionId} />
    </Panel>
  );
}
