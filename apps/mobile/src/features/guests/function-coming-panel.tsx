import { useGuestHeadcount } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { FunctionGiven } from "@/features/given-numbers/function-given";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsHref } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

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
          variant="secondary"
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
        items={[
          {
            key: "coming",
            label: "Coming",
            value: String(fn.coming),
            detail: `Of ${fn.invited} asked`,
          },
          { key: "not-coming", label: "Can’t come", value: String(fn.notComing) },
          { key: "maybe", label: "Maybe", value: String(fn.maybe) },
          { key: "no-reply", label: "To answer", value: String(fn.noReply) },
        ]}
      />
      <FunctionGiven projectId={projectId} functionId={functionId} />
    </Panel>
  );
}
