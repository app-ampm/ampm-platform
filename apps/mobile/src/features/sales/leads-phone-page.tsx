import { View } from "react-native";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Skeleton, Stack, Text, type PageLink } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { LongRowList, RowList } from "@/components/row-list";

import { inOrderOfNeed, leadsToCallFirst } from "./lead-order";
import { LeadPhoneCard } from "./lead-phone-card";
import { LeadPhoneRow } from "./lead-phone-row";
import { isCallDue } from "./lead-signals";
import type { StageCount } from "./lead-stage";
import { LeadsStageChips } from "./leads-stage-chips";
import { statusLabel } from "./sales.format";

interface LeadsProps {
  readonly leads: readonly LeadView[];
  readonly now: number;
  readonly linkTo: (leadId: string) => PageLink;
}

/** Whoever needs something from AMPM: the first on ivory with its buttons, the rest a press from a call. */
function CallFirst({ leads: [first, ...rest], now, linkTo }: LeadsProps) {
  if (!first) return null;
  return (
    <View
      role="group"
      accessibilityLabel={isCallDue(first, now) ? "Call these first" : "Look at these first"}
      className="gap-2.5"
      testID="leads-call-first"
    >
      <LeadPhoneCard lead={first} now={now} link={linkTo(first.id)} />
      {rest.length > 0 ? (
        // The card closes above it, so its first row needs no rule.
        <View className="-mt-px">
          <RowList>
            {rest.map((lead) => (
              <LeadPhoneRow
                key={lead.id}
                lead={lead}
                now={now}
                link={linkTo(lead.id)}
                ends="call"
              />
            ))}
          </RowList>
        </View>
      ) : null}
    </View>
  );
}

export interface LeadsPhonePageProps extends LeadsProps {
  /** Whether the picked stage's leads are still on their way. */
  readonly isPending: boolean;
  /** Every loaded lead whatever its stage, which `leads` leaves out once a stage is picked. */
  readonly every: readonly LeadView[];
  readonly stages: readonly StageCount[];
  /** Whether more wait unloaded, so that a stage may hold more than its chip says. */
  readonly hasMore: boolean;
  readonly stage: LeadStatus | undefined;
  readonly onStage: (stage: LeadStatus | undefined) => void;
}

type RestProps = Pick<LeadsPhonePageProps, "isPending" | "stage"> &
  LeadsProps & { readonly title: string };

/** Everyone else, or the leads of one stage. */
function Rest({ leads, now, linkTo, title, isPending, stage }: RestProps) {
  if (!stage && leads.length === 0) return null;
  return (
    <ListPart title={title} testID="leads-rest">
      {isPending ? <Skeleton className="h-20 w-full rounded-md" /> : null}
      {!isPending && leads.length === 0 ? <Text tone="muted">Nobody is at this stage.</Text> : null}
      {leads.length > 0 ? (
        <LongRowList
          rows={inOrderOfNeed(leads, now)}
          keyExtractor={({ id }) => id}
          renderRow={(lead) => (
            <LeadPhoneRow
              lead={lead}
              now={now}
              link={linkTo(lead.id)}
              ends={stage ? "call" : "stage"}
            />
          )}
        />
      ) : null}
    </ListPart>
  );
}

/**
 * The leads on a phone (AmLeads), in the team's new look: the stages as chips, whoever needs a call, and the rest, or the
 * leads of the stage whose chip was pressed.
 *
 *   <LeadsPhonePage leads={leads} every={every} stages={countStages(every)} stage={stage} onStage={setStage} … />
 */
export function LeadsPhonePage(props: LeadsPhonePageProps) {
  const { leads, every, now, linkTo, stage, onStage } = props;
  // One stage's leads take the first place, or its chip would seem to do nothing.
  const first = stage ? [] : leadsToCallFirst(every, now);
  const everyone = first.length > 0 ? "Everyone else" : "Everyone";
  return (
    <Stack gap={4.5} testID="leads-phone">
      <LeadsStageChips
        stages={props.stages}
        isPartial={props.hasMore}
        selected={stage}
        onSelect={(status) => onStage(status === stage ? undefined : status)}
        onEveryone={() => onStage(undefined)}
      />
      <CallFirst leads={first} now={now} linkTo={linkTo} />
      <Rest
        leads={leads.filter((lead) => !first.includes(lead))}
        now={now}
        linkTo={linkTo}
        title={stage ? statusLabel(stage) : everyone}
        isPending={props.isPending}
        stage={stage}
      />
    </Stack>
  );
}
