import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useBookingMilestones, useProposalDocumentLink } from "@ampm/api-client";
import type { HotelProposalClientView } from "@ampm/core";
import { Card, cn, focusRingStyles, Icon, Text, useLayoutAt } from "@ampm/ui";

import { decideNote } from "@/features/approvals/approvals.format";

import { useOpenLink } from "../hotels-admin/use-open-link";
import { ProposalDecision } from "./proposal-decision";
import { answerLine, depositDue, heldLine, ifYouSayYes } from "./proposal-page.format";
import { ProposalPrice } from "./proposal-price";
import { versionTitle } from "./proposal.format";
import { useCanAnswer, useProposalAnswering } from "./use-proposal-answering";

interface PaperProps {
  readonly proposal: HotelProposalClientView;
}

export interface ProposalCardProps extends PaperProps {
  /** Beside its name, in place of how long the price is held: "Not sent yet". */
  readonly note?: string | undefined;
  /** Under the price: the answer, the document. */
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/** One version on the page's ivory card (AProposal): its name, how long the price is held, and what it costs. */
export function ProposalCard({ proposal, note, children, testID }: ProposalCardProps) {
  return (
    <Card tone="ivory" className="gap-4.5 p-5 md:px-9 md:pb-6 md:pt-8" testID={testID}>
      <View className="flex-row flex-wrap items-center justify-between gap-x-5 gap-y-0.5">
        <Text weight="bold" accessibilityRole="header" aria-level={2} className="text-md">
          {versionTitle(proposal.versionNumber)}
        </Text>
        <Text tone="body" className="text-sm" testID="proposal-held">
          {note ?? heldLine(proposal, new Date())}
        </Text>
      </View>
      <ProposalPrice proposal={proposal} />
      {children}
    </Card>
  );
}

/** What a yes would set going, before it is said. */
function IfYouSayYes({ proposal }: PaperProps) {
  const milestones = useBookingMilestones(proposal.enquiryId);
  const deposit = depositDue(milestones.data?.items ?? []);
  const { stillNeeded } = useProposalAnswering(proposal);
  return (
    <View className="gap-1 rounded bg-surface-inset px-5 py-4">
      <Text weight="bold" accessibilityRole="header" aria-level={3} className="text-md">
        If you say yes
      </Text>
      <Text className="text-md">{ifYouSayYes(deposit, new Date(), stillNeeded)}</Text>
    </View>
  );
}

/** The document AMPM prepared, opened through a fresh link each time. */
export function ProposalDocument({ proposal }: PaperProps) {
  const link = useProposalDocumentLink("client");
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(proposal.id, callbacks));
  if (!proposal.documentId) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: link.isPending }}
      onPress={open}
      className={cn(
        "min-h-12 flex-row items-center justify-between gap-3.5 border-t border-subtle pt-3",
        focusRingStyles,
      )}
      testID="proposal-document"
    >
      <Text variant="label">Open the full proposal</Text>
      <Icon name="arrow-right" size="sm" />
    </Pressable>
  );
}

/** What was answered, once it was. */
function Answered({ proposal }: PaperProps) {
  const line = answerLine(proposal, new Date(), useProposalAnswering(proposal));
  if (!line) return null;
  return (
    <View className="rounded bg-surface-inset px-5 py-4" testID="proposal-answered">
      <Text weight="semibold" className="text-md">
        {line}
      </Text>
    </View>
  );
}

/** Under a phone's price, whose buttons are at the page's foot: by when to answer, and who else can. */
function DecideNote({ proposal }: PaperProps) {
  const { approval, readerId } = useProposalAnswering(proposal);
  if (!approval) return null;
  return (
    <Text tone="muted" className="text-sm" testID="proposal-decide-note">
      {decideNote(approval, readerId, new Date())}
    </Text>
  );
}

export interface ProposalPaperProps extends PaperProps {
  /** It can be read, not changed: the answer is not asked for. */
  readonly isReadOnly?: boolean | undefined;
}

/**
 * One version of the hotel's proposal and the answer to it (AProposal): what it costs and what of, what a yes sets
 * going, and the buttons, which a phone has at the page's foot (`ProposalFooter`). Client amounts only.
 *
 *   <ProposalPaper proposal={proposal} />
 */
export function ProposalPaper({ proposal, isReadOnly = false }: ProposalPaperProps) {
  const isWide = useLayoutAt("md");
  const isOpen = proposal.status === "shared" && !isReadOnly;
  const canAnswer = useCanAnswer(proposal, isReadOnly);
  return (
    <ProposalCard proposal={proposal} testID={`proposal-${proposal.id}`}>
      <Answered proposal={proposal} />
      {canAnswer ? <IfYouSayYes proposal={proposal} /> : null}
      {canAnswer && !isWide ? <DecideNote proposal={proposal} /> : null}
      {isOpen && (isWide || !canAnswer) ? <ProposalDecision proposal={proposal} /> : null}
      {canAnswer && isWide ? (
        <Text className="text-sm">We’ll ask you once more before anything is booked.</Text>
      ) : null}
      <ProposalDocument proposal={proposal} />
    </ProposalCard>
  );
}
