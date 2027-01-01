import type { RateCardView, RateItemView, VerificationView } from "@ampm/core";
import { Button, InternalPanel, Row, Section, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import type { RateItemPlaces } from "./hotels-admin.format";
import { seasonChip } from "./rate-lines.format";
import { RateLinesTable } from "./rate-lines-table";
import type { RateSheet } from "./rate-sheets";
import type { HotelRowPermissions } from "./use-hotel-record-permissions";

export interface RateCardPanelProps {
  readonly card: RateCardView;
  /** The hotel's live rooms and venues (the staff hotel the screen reads); undefined until it loads. */
  readonly places: RateItemPlaces | undefined;
  /** The hotel's checks, one of which dates the season. */
  readonly verifications: readonly VerificationView[];
  /** What the person may do with the season and its lines. */
  readonly can: HotelRowPermissions;
  readonly onOpen: (sheet: RateSheet) => void;
}

type SeasonProps = Pick<RateCardPanelProps, "card" | "can" | "onOpen">;

interface SeasonActionProps {
  readonly label: string;
  readonly spoken?: string | undefined;
  readonly onPress: () => void;
  readonly testID: string;
}

function SeasonAction({ label, spoken, onPress, testID }: SeasonActionProps) {
  return (
    <Button variant="link" size="sm" accessibilityLabel={spoken} onPress={onPress} testID={testID}>
      {label}
    </Button>
  );
}

/**
 * What can be done with the season as a whole, quietly under its lines: edit it, copy it, start another, close it,
 * remove it. One that is over can only be copied or removed (D-236).
 */
function SeasonActions({ card, can, onOpen }: SeasonProps) {
  const id = `rate-card-${card.id}`;
  const canChange = can.canUpdate && card.status !== "retired";
  if (!canChange && !can.canCreate && !can.canDelete) return null;
  return (
    <Row wrap className="gap-x-6 border-t border-subtle pt-2" testID={`${id}-actions`}>
      {canChange ? (
        <SeasonAction
          label="Edit the season"
          onPress={() => onOpen({ kind: "edit" })}
          testID={`${id}-edit`}
        />
      ) : null}
      {can.canCreate ? (
        <SeasonAction
          label="Copy to another season"
          onPress={() => onOpen({ kind: "duplicate" })}
          testID={`${id}-duplicate`}
        />
      ) : null}
      {can.canCreate ? (
        <SeasonAction
          label="New season"
          onPress={() => onOpen({ kind: "new" })}
          testID="rate-card-add"
        />
      ) : null}
      {canChange ? (
        <SeasonAction
          label="Close it"
          onPress={() => onOpen({ kind: "retire" })}
          testID={`${id}-retire`}
        />
      ) : null}
      {can.canDelete ? (
        <SeasonAction
          label="Remove"
          spoken={`Remove ${card.name}`}
          onPress={() => onOpen({ kind: "remove" })}
          testID={`${id}-delete`}
        />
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
  return (
    <>
      {card.items.length === 0 ? (
        <Text tone="muted">
          {can.canCreate ? "No lines yet. Add what this season charges for." : "No lines yet."}
        </Text>
      ) : null}
      {shown.length > 0 ? (
        <RateLinesTable items={shown} places={places} testID="rate-lines" {...actions} />
      ) : null}
      {can.canCreate && !isOver ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => onOpen({ kind: "item", item: null })}
          className="self-start"
          testID={`rate-card-${card.id}-add-item`}
        >
          Add a line
        </Button>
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
 * One season's rates (ARateCard): its name and how old it is, its lines, those only the team sees behind the lock, and
 * what whoever may can do with it. A season that is over is read-only (D-236).
 *
 *   <RateCardPanel card={card} places={hotel} verifications={checks} can={can} onOpen={setSheet} />
 */
export function RateCardPanel(props: RateCardPanelProps) {
  const { card, verifications, can, onOpen } = props;
  return (
    <Section
      title={card.name}
      trailing={
        <StatusMark
          {...seasonChip(card, verifications, new Date())}
          testID={`rate-card-${card.id}-status`}
        />
      }
      testID={`rate-card-panel-${card.id}`}
    >
      <SeasonLines {...props} />
      <SeasonActions card={card} can={can} onOpen={onOpen} />
    </Section>
  );
}
