import { Panel } from "@/components/panel";

import { KINDS } from "./guest-help.format";
import { HelpDetail } from "./help-detail";
import type { HelpHolderProps } from "./help-holder";

/**
 * One guest who needs help on a paper card of its own: beside the list at a desk, and as a page on a phone.
 *
 *   <HelpBeside key={item.id} projectId={projectId} item={item} />
 */
export function HelpBeside(props: HelpHolderProps) {
  return (
    <Panel title={KINDS[props.item.kind].title} testID="help-detail">
      <HelpDetail {...props} />
    </Panel>
  );
}
