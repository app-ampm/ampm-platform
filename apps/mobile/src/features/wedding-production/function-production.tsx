import { useState, type ReactNode } from "react";

import type { ArtistBooking, FunctionProduction, Money, ProductionItem } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Fold } from "@/components/fold";
import { Panel } from "@/components/panel";
import { functionWhen } from "@/features/wedding-readiness/readiness.format";

import type { ActTarget } from "./act-form";
import { ActRow } from "./act-row";
import type { FeeTarget } from "./fee-sheet";
import { functionStanding } from "./production.format";
import type { RemoveTarget } from "./remove-sheet";
import { ThingRow } from "./thing-row";
import type { ProductionPermissions } from "./use-production-permissions";
import type { ThingTarget } from "./use-thing-form";

/** Which sheet is open, and on what. */
export type ProductionSheet =
  | { readonly sheet: "act"; readonly target: ActTarget }
  | { readonly sheet: "thing"; readonly target: ThingTarget }
  | { readonly sheet: "fee"; readonly target: FeeTarget }
  | { readonly sheet: "remove"; readonly target: RemoveTarget };

export interface FunctionProductionProps {
  readonly projectId: string;
  readonly entry: FunctionProduction;
  /** RESTRICTED-FINANCE: what each act is paid; null where the reader may not know. */
  readonly fees: ReadonlyMap<string, Money> | null;
  readonly may: ProductionPermissions;
  readonly now: Date;
  readonly open: (sheet: ProductionSheet) => void;
}

interface PartProps {
  readonly title: string;
  readonly empty: string;
  readonly isEmpty: boolean;
  /** One more of them, for whoever may add one. */
  readonly add: { readonly label: string; readonly onPress: () => void } | null;
  readonly children: ReactNode;
  readonly testID: string;
}

function Part({ title, empty, isEmpty, add, children, testID }: PartProps) {
  return (
    <Stack gap={2} testID={testID}>
      <Text weight="bold" accessibilityRole="header">
        {title}
      </Text>
      {isEmpty ? <Text tone="muted">{empty}</Text> : <Stack>{children}</Stack>}
      {add ? (
        <Button
          variant="link"
          size="sm"
          icon="plus"
          className="self-start"
          onPress={add.onPress}
          testID={`${testID}-add`}
        >
          {add.label}
        </Button>
      ) : null}
    </Stack>
  );
}

/** The row that is unfolded, one at a time. */
function useOneOpen() {
  const [openId, setOpenId] = useState<string | null>(null);
  return (id: string) => ({
    isOpen: openId === id,
    onToggle: () => setOpenId(openId === id ? null : id),
  });
}

function Acts({ projectId, entry, fees, may, now, open }: FunctionProductionProps) {
  const { function: fn, artists } = entry;
  const unfolds = useOneOpen();
  const rowOf = (act: ArtistBooking) => {
    const fee = fees ? (fees.get(act.id) ?? null) : undefined;
    return (
      <ActRow
        key={act.id}
        {...{ projectId, act, now, may, fee, functionDate: fn.functionDate }}
        {...unfolds(act.id)}
        onChange={() => open({ sheet: "act", target: { function: fn, act } })}
        onFee={() => open({ sheet: "fee", target: { act, fee: fee ?? null } })}
        onRemove={() => open({ sheet: "remove", target: { kind: "act", act } })}
        onRemoveFile={(file) => open({ sheet: "remove", target: { kind: "file", act, file } })}
      />
    );
  };
  const coming = artists.filter(({ status }) => status !== "cancelled");
  const calledOff = artists.filter(({ status }) => status === "cancelled");
  const add = () => open({ sheet: "act", target: { function: fn, act: "new" } });
  return (
    <Part
      title="Who’s performing"
      empty="Nobody yet."
      isEmpty={artists.length === 0}
      add={may.canWriteActs ? { label: "Add an artist", onPress: add } : null}
      testID={`acts-of-${fn.id}`}
    >
      {coming.map(rowOf)}
      {calledOff.length > 0 ? (
        <Fold label={`${calledOff.length} called off`} testID={`acts-off-${fn.id}`}>
          <Stack>{calledOff.map(rowOf)}</Stack>
        </Fold>
      ) : null}
    </Part>
  );
}

function Things({ projectId, entry, may, now, open }: FunctionProductionProps) {
  const { function: fn, items, checks } = entry;
  const unfolds = useOneOpen();
  const at = { function: fn, checks };
  const rowOf = (item: ProductionItem) => (
    <ThingRow
      key={item.id}
      {...{ projectId, item, now, may }}
      {...unfolds(item.id)}
      checkTitle={checks.find(({ id }) => id === item.checkId)?.title}
      onChange={() => open({ sheet: "thing", target: { ...at, item } })}
      onRemove={() => open({ sheet: "remove", target: { kind: "thing", item } })}
    />
  );
  const needed = items.filter(({ status }) => status !== "struck");
  const down = items.filter(({ status }) => status === "struck");
  const add = () => open({ sheet: "thing", target: { ...at, item: "new" } });
  return (
    <Part
      title="Stage needs"
      empty="Nothing is written down yet."
      isEmpty={items.length === 0}
      add={may.canWriteThings ? { label: "Add what is needed", onPress: add } : null}
      testID={`things-of-${fn.id}`}
    >
      {needed.map(rowOf)}
      {down.length > 0 ? (
        <Fold label={`${down.length} taken down`} testID={`things-down-${fn.id}`}>
          <Stack>{down.map(rowOf)}</Stack>
        </Fold>
      ) : null}
    </Part>
  );
}

/**
 * One function's artists and stage (Admin-Production, TW-64): who performs and when, then what has to be there and
 * working, by the time it is needed.
 *
 *   <FunctionProductionPanel projectId={projectId} entry={entry} fees={fees} may={may} now={now} open={setSheet} />
 */
export function FunctionProductionPanel(props: FunctionProductionProps) {
  const { entry } = props;
  const { function: fn } = entry;
  const standing = functionStanding(entry);
  return (
    <Panel title={fn.name} testID={`production-of-${fn.id}`}>
      <Stack gap={1}>
        <Text tone="muted">{[functionWhen(entry), fn.venue].filter(Boolean).join(". ")}</Text>
        {standing ? <Text weight="bold">{standing}</Text> : null}
      </Stack>
      <Acts {...props} />
      <Things {...props} />
    </Panel>
  );
}
