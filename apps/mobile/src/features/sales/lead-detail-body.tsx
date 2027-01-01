import { View } from "react-native";

import type { LeadView } from "@ampm/core";
import { Stack, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

import { LeadActivityPart } from "./lead-activity-part";
import { LeadAboutPanel } from "./lead-about-panel";
import { LeadDemoCard } from "./lead-demo-card";
import { LeadNextCard } from "./lead-next-card";
import { LeadQuestionnairePart } from "./lead-questionnaire-part";
import { LeadStages } from "./lead-stages";
import { LeadWishesPart } from "./lead-wishes-part";

export interface LeadDetailBodyProps {
  readonly lead: LeadView;
  /** Opens the note sheet. */
  readonly onAddNote: () => void;
  /** Opens the invitation. */
  readonly onInvite: () => void;
}

/**
 * A loaded lead (ALead): its stages, then what has happened, what they want and what they told us, beside the one thing
 * to do next, who they are and their demo. One column below 1024, with what to do next first. The parts that hold a
 * sheet or a form keep their place at every width, so what is typed in them survives a resize; only the card moves.
 *
 *   <LeadDetailBody lead={lead} onAddNote={() => setLogging(true)} onInvite={() => setInviting(true)} />
 */
export function LeadDetailBody({ lead, onAddNote, onInvite }: LeadDetailBodyProps) {
  const isDesk = useLayoutAt("lg");
  const next = <LeadNextCard lead={lead} onAdd={onAddNote} onInvite={onInvite} />;
  return (
    <Stack gap={isDesk ? 12 : 6}>
      {isDesk ? null : next}
      <LeadStages lead={lead} />
      <PageColumns
        look="close"
        testID="lead-columns"
        main={
          <>
            <LeadActivityPart lead={lead} onAdd={onAddNote} />
            <LeadWishesPart lead={lead} />
            <LeadQuestionnairePart lead={lead} />
          </>
        }
        side={
          <View className="gap-6" testID="lead-side">
            {isDesk ? next : null}
            <LeadAboutPanel lead={lead} />
            <LeadDemoCard lead={lead} />
          </View>
        }
      />
    </Stack>
  );
}
