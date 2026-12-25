import type { ReactNode } from "react";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Button, Card, Row, Skeleton, Stack, Text, type PageLink } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { inOrderOfNeed, leadsToCallFirst } from "./lead-order";
import { LeadPhoneCard } from "./lead-phone-card";
import { LeadPhoneRow } from "./lead-phone-row";
import { isCallDue } from "./lead-signals";
import type { StageCount } from "./lead-stage";
import { LeadsStageTiles } from "./leads-stage-tiles";
import { statusLabel } from "./sales.format";

interface PartProps {
  readonly title: string;
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

function Part({ title, trailing, children, testID }: PartProps) {
  return (
    <Stack gap={2.5} testID={testID}>
      <Row gap={3} justify="between" className="min-h-9">
        <Text variant="heading" accessibilityRole="header" className="min-w-36 flex-1 text-xl">
          {title}
        </Text>
        {trailing}
      </Row>
      {children}
    </Stack>
  );
}

interface LeadsProps {
  readonly leads: readonly LeadView[];
  readonly now: number;
  readonly linkTo: (leadId: string) => PageLink;
}

/** Whoever needs something from AMPM: the first with its buttons, the rest a press from a call. */
function CallFirst({ leads: [first, ...rest], now, linkTo }: LeadsProps) {
  if (!first) return null;
  return (
    <Part
      title={isCallDue(first, now) ? "Call these first" : "Look at these first"}
      testID="leads-call-first"
    >
      <Card tone="paper" padding="none" className="px-3.5">
        <LeadPhoneCard lead={first} now={now} isFirst isBare link={linkTo(first.id)} />
        {rest.map((lead) => (
          <LeadPhoneRow
            key={lead.id}
            lead={lead}
            now={now}
            link={linkTo(lead.id)}
            ends="call"
            isFirst={false}
          />
        ))}
      </Card>
    </Part>
  );
}

export interface LeadsPhonePageProps extends LeadsProps {
  /** Whether the picked stage's leads are still on their way. */
  readonly isPending: boolean;
  /** Every loaded lead whatever its stage, which `leads` leaves out once a stage is picked. */
  readonly every: readonly LeadView[];
  readonly stages: readonly StageCount[];
  /** Whether more wait unloaded, so that a stage may hold more than its tile says. */
  readonly hasMore: boolean;
  readonly stage: LeadStatus | undefined;
  readonly onStage: (stage: LeadStatus | undefined) => void;
}

type RestProps = Pick<LeadsPhonePageProps, "isPending" | "stage" | "onStage"> &
  LeadsProps & { readonly title: string };

/** Everyone else, or the leads of one stage with the way back to them all. */
function Rest({ leads, now, linkTo, title, isPending, stage, onStage }: RestProps) {
  if (!stage && leads.length === 0) return null;
  return (
    <Part
      title={title}
      trailing={
        stage ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onStage(undefined)}
            testID="leads-every-stage"
          >
            Show everyone
          </Button>
        ) : undefined
      }
      testID="leads-rest"
    >
      {isPending ? <Skeleton className="h-20 w-full rounded-xl" /> : null}
      {!isPending && leads.length === 0 ? <Text tone="muted">Nobody is at this stage.</Text> : null}
      <RowList>
        {inOrderOfNeed(leads, now).map((lead, index) => (
          <LeadPhoneRow
            key={lead.id}
            lead={lead}
            now={now}
            link={linkTo(lead.id)}
            ends={stage ? "call" : "stage"}
            isFirst={index === 0}
          />
        ))}
      </RowList>
    </Part>
  );
}

/**
 * The leads on a phone, in the team's new look: whoever needs a call, how far everyone is, and the rest, or the leads of
 * the stage whose tile was pressed.
 *
 *   <LeadsPhonePage leads={leads} every={every} stages={countStages(every)} stage={stage} onStage={setStage} … />
 */
export function LeadsPhonePage(props: LeadsPhonePageProps) {
  const { leads, every, now, linkTo, stage, onStage } = props;
  // One stage's leads take the first place, or its tile would seem to do nothing.
  const first = stage ? [] : leadsToCallFirst(every, now);
  const everyone = first.length > 0 ? "Everyone else" : "Everyone";
  return (
    <Stack gap={5} testID="leads-phone">
      <CallFirst leads={first} now={now} linkTo={linkTo} />
      <Part title="How far they are" testID="leads-how-far">
        <LeadsStageTiles
          stages={props.stages}
          isPartial={props.hasMore}
          selected={stage}
          onSelect={(status) => onStage(status === stage ? undefined : status)}
        />
      </Part>
      <Rest
        leads={leads.filter((lead) => !first.includes(lead))}
        now={now}
        linkTo={linkTo}
        title={stage ? statusLabel(stage) : everyone}
        isPending={props.isPending}
        stage={stage}
        onStage={onStage}
      />
    </Stack>
  );
}
