import { Card } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { helpTitle } from "./guest-help.format";
import { HelpDetail } from "./help-detail";
import type { HelpHolderProps } from "./help-holder";

export interface HelpBesideProps extends HelpHolderProps {
  /** Carries its own title: beside the list, where no page has it. */
  readonly isTitled?: boolean | undefined;
}

/**
 * One guest who needs help on a panel of its own (AGuestHelp): beside the list at a desk, and under its title as a page.
 *
 *   <HelpBeside key={item.id} projectId={projectId} item={item} isTitled />
 */
export function HelpBeside({ isTitled = false, ...props }: HelpBesideProps) {
  if (isTitled) {
    return (
      <Panel title={helpTitle(props.item)} testID="help-detail">
        <HelpDetail {...props} />
      </Panel>
    );
  }
  return (
    <Card padding="none" className="max-w-160 p-5 md:px-8 md:py-7" testID="help-detail">
      <HelpDetail {...props} />
    </Card>
  );
}
