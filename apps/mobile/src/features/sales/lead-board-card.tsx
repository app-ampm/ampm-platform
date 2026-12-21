import { View } from "react-native";

import type { LeadView } from "@ampm/core";
import { Artwork, Avatar, Card, sceneFor, Stack, StatusChip, Text } from "@ampm/ui";

import { leadCardLabel } from "./lead-signals";
import { LeadSignalLines } from "./lead-signal-lines";
import { leadPlan } from "./sales.format";

export interface LeadBoardCardProps {
  readonly lead: LeadView;
  /** The time due calls are measured against, in milliseconds: the board reads the clock once. */
  readonly now: number;
  /** The lead to start with: gold, one on the board. */
  readonly isFirst: boolean;
  readonly onPress: () => void;
}

/** Gold for the one to start with, deep peacock for one who has joined, paper for the rest. */
function toneOf(lead: LeadView, isFirst: boolean): "gold" | "peacock" | "paper" {
  if (isFirst) return "gold";
  return lead.status === "converted" ? "peacock" : "paper";
}

/** The place they have in mind, with who looks after the lead on its corner. */
function CardPicture({ lead }: { readonly lead: LeadView }) {
  return (
    <View className="h-18">
      <Artwork name={sceneFor(lead.destinationText, lead.id)} className="h-full w-full" />
      {/* Absolute: the owner sits on the picture's corner, as on the board. */}
      <View className="absolute bottom-2 right-2">
        {lead.ownerName ? (
          <Avatar name={lead.ownerName} size="sm" tone="ink" />
        ) : (
          <StatusChip label="No owner" tone="danger" icon={null} size="sm" />
        )}
      </View>
    </View>
  );
}

/**
 * One lead in a stage's column (Admin-Leads): the place as a picture with its owner on the corner, the
 * name, where, when and how many, and what is next or late.
 *
 *   <LeadBoardCard lead={lead} now={Date.now()} isFirst={false} onPress={() => openLead(lead.id)} />
 */
export function LeadBoardCard({ lead, now, isFirst, onPress }: LeadBoardCardProps) {
  return (
    <Card
      tone={toneOf(lead, isFirst)}
      padding="none"
      className="rounded-lg md:rounded-lg"
      onPress={onPress}
      accessibilityLabel={leadCardLabel(lead, now)}
      testID={`lead-card-${lead.id}`}
    >
      <CardPicture lead={lead} />
      <Stack className="gap-0.5 px-3.5 pb-3 pt-2.5">
        <Text variant="heading" accessibilityRole="none" numberOfLines={2} className="text-xl">
          {lead.name}
        </Text>
        <Text weight="semibold" tone="muted" className="text-sm">
          {leadPlan(lead)}
        </Text>
        <LeadSignalLines lead={lead} now={now} />
      </Stack>
    </Card>
  );
}
