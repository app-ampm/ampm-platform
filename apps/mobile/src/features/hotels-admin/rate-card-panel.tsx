import type { RateCardView, RateItemView, VerificationView } from "@ampm/core";
import { Button, Callout, InternalPanel, Row, StatusChip, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import type { RateItemPlaces } from "./hotels-admin.format";
import { seasonChip, seasonDays, seasonNote } from "./rate-lines.format";
import { RateLinesTable } from "./rate-lines-table";
import type { RateSheet } from "./rate-sheets";
import type { HotelRowPermissions } from "./use-hotel-record-permissions";

export interface RateCardPanelProps {
  readonly card: RateCardView;
  /** The hotel's live rooms and venues (the staff hotel the screen reads); undefined until it loads. */
  readonly places: RateItemPlaces | undefined;
  /** The hotel's checks, one of which dates the season's chip. */
  readonly verifications: readonly VerificationView[];
  /** What the person may do with the season and its lines. */
  readonly can: HotelRowPermissions;
  readonly onOpen: (sheet: RateSheet) => void;
}

/** Where the rates came from and the team's notes on them (RESTRICTED), in the team-only panel. */
function SeasonNotes({ card }: { readonly card: RateCardView }) {
  const facts = [
    card.source ? { key: "source", label: "Came from", value: card.source } : null,
    card.internalNotes ? { key: "notes", label: "Our notes", value: card.internalNotes } : null,
  ].flatMap((fact) => fact ?? []);
  if (facts.length === 0) return null;
  return (
    <InternalPanel testID={`rate-card-${card.id}-internal`}>
      <FactRows items={facts} />
    </InternalPanel>
  );
}

/** Edit and Retire a season still in use, and Remove; one that is over keeps only Remove (D-236). */
function SeasonActions({ card, can, onOpen }: Pick<RateCardPanelProps, "card" | "can" | "onOpen">) {
  const id = `rate-card-${card.id}`;
  const isOver = card.status === "retired";
  if (!can.canDelete && (isOver || !can.canUpdate)) return null;
  return (
    <Row gap={2} wrap>
      {isOver || !can.canUpdate ? null : (
        <>
          <Button
            variant="secondary"
            size="sm"
            icon="edit"
            onPress={() => onOpen({ kind: "edit" })}
            testID={`${id}-edit`}
          >
            Edit the season
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon="lock"
            onPress={() => onOpen({ kind: "retire" })}
            testID={`${id}-retire`}
          >
            Close it
          </Button>
        </>
      )}
      {can.canDelete ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          accessibilityLabel={`Remove ${card.name}`}
          onPress={() => onOpen({ kind: "remove" })}
          testID={`${id}-delete`}
        >
          Remove
        </Button>
      ) : null}
    </Row>
  );
}

/** The season's lines: those clients see, then those only the team sees, in the team-only panel. */
function SeasonLines({ card, places, can, onOpen }: Omit<RateCardPanelProps, "verifications">) {
  const isOver = card.status === "retired";
  const actions = isOver
    ? {}
    : {
        onEdit: can.canUpdate ? (item: RateItemView) => onOpen({ kind: "item", item }) : undefined,
        onDelete: can.canDelete
          ? (item: RateItemView) => onOpen({ kind: "remove-item", item })
          : undefined,
      };
  const shown = card.items.filter((item) => item.clientVisible);
  const hidden = card.items.filter((item) => !item.clientVisible);
  if (card.items.length === 0) {
    return (
      <Text tone="muted">
        {can.canCreate ? "No lines yet. Add what this season charges for." : "No lines yet."}
      </Text>
    );
  }
  return (
    <>
      {shown.length > 0 ? (
        <RateLinesTable items={shown} places={places} testID="rate-lines" {...actions} />
      ) : null}
      {hidden.length > 0 ? (
        <InternalPanel label="Clients never see these lines" testID="rate-lines-internal">
          <RateLinesTable items={hidden} places={places} isInternal {...actions} />
        </InternalPanel>
      ) : null}
    </>
  );
}

/**
 * One season's rates (Admin-Rates): its name and whether it is checked, the days it covers, its lines, what
 * its state means for clients, the team's notes, and Edit, Close and Remove for who may. A season that is
 * over is read-only (D-236).
 *
 *   <RateCardPanel card={card} places={hotel} verifications={checks} can={can} onOpen={setSheet} />
 */
export function RateCardPanel(props: RateCardPanelProps) {
  const { card, verifications, can, onOpen } = props;
  const chip = seasonChip(card, verifications, new Date());
  const days = seasonDays(card);
  return (
    <Panel
      title={card.name}
      trailing={
        <StatusChip
          label={chip.label}
          tone={chip.tone}
          icon={card.status === "stale" ? "history" : undefined}
          testID={`rate-card-${card.id}-status`}
        />
      }
      testID={`rate-card-panel-${card.id}`}
    >
      {days ? <Text tone="muted">{days}</Text> : null}
      <SeasonLines {...props} />
      <Callout kind="info" title={seasonNote(card.status)} testID={`rate-card-${card.id}-note`} />
      <SeasonNotes card={card} />
      <SeasonActions card={card} can={can} onOpen={onOpen} />
    </Panel>
  );
}
