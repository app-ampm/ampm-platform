import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { ArtistBooking, FunctionProduction, Money, ProductionItem } from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { MoreRows } from "@/features/wedding-readiness/more-rows";
import { functionWhen } from "@/features/wedding-readiness/readiness.format";

import type { ActTarget } from "./act-form";
import { FeesPanel, TravelPanel } from "./act-panels";
import { ACT_COLUMNS, ActRow } from "./act-row";
import type { FeeTarget } from "./fee-sheet";
import { functionStanding } from "./production.format";
import { ProductionHeads, type ProductionColumn } from "./production-row";
import type { RemoveTarget } from "./remove-sheet";
import { THING_COLUMNS, ThingRow } from "./thing-row";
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
  readonly name: string;
  readonly columns: readonly ProductionColumn[];
  readonly rows: readonly ReactNode[];
  /** What no longer counts, a press away: called off, taken down again. */
  readonly over: readonly ReactNode[];
  readonly overWords: string;
  readonly empty: string;
  readonly trailing?: ReactNode;
  readonly testID: string;
  readonly overTestID: string;
}

/** One table of the page: its columns' names, its rows, and those that are over behind a link. */
function Part({ title, name, columns, rows, over, overWords, empty, ...rest }: PartProps) {
  const { trailing, testID, overTestID } = rest;
  return (
    <Section title={title} trailing={trailing} testID={testID}>
      {rows.length > 0 ? (
        <View>
          <ProductionHeads title={name} columns={columns} />
          <MoreRows
            rows={rows}
            rest={over}
            show={`Show ${overWords}`}
            hide="Hide them"
            testID={overTestID}
          />
        </View>
      ) : (
        <>
          <Text>{empty}</Text>
          <MoreRows
            rows={[]}
            rest={over}
            show={`Show ${overWords}`}
            hide="Hide them"
            testID={overTestID}
          />
        </>
      )}
    </Section>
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

const isComing = ({ status }: ArtistBooking): boolean => status !== "cancelled";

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
  const off = artists.filter((act) => !isComing(act));
  return (
    <Part
      title="Artists"
      name="Name"
      columns={ACT_COLUMNS}
      rows={artists.filter(isComing).map(rowOf)}
      over={off.map(rowOf)}
      overWords={`${String(off.length)} called off`}
      empty="Nobody performs yet."
      testID={`acts-of-${fn.id}`}
      overTestID={`acts-off-${fn.id}`}
    />
  );
}

/** One more thing the stage needs, for whoever may write it down. */
function AddThing({ onPress, testID }: { readonly onPress: () => void; readonly testID: string }) {
  return (
    <Button variant="link" size="sm" onPress={onPress} testID={testID}>
      Add what is needed
    </Button>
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
  const down = items.filter(({ status }) => status === "struck");
  return (
    <Part
      title="Stage needs"
      name="What"
      columns={THING_COLUMNS}
      rows={items.filter(({ status }) => status !== "struck").map(rowOf)}
      over={down.map(rowOf)}
      overWords={`${String(down.length)} taken down`}
      empty="Nothing is written down yet."
      trailing={
        may.canWriteThings ? (
          <AddThing
            onPress={() => open({ sheet: "thing", target: { ...at, item: "new" } })}
            testID={`things-of-${fn.id}-add`}
          />
        ) : undefined
      }
      testID={`things-of-${fn.id}`}
      overTestID={`things-down-${fn.id}`}
    />
  );
}

/** When and where it is, and how far its artists and its stage are. */
function Standing({ entry }: Pick<FunctionProductionProps, "entry">) {
  const standing = functionStanding(entry);
  return (
    <View className="gap-0.5">
      <Text className="text-md">
        {[functionWhen(entry), entry.function.venue].filter(Boolean).join(". ")}
      </Text>
      {standing ? (
        <Text weight="semibold" tone="primary" className="text-md">
          {standing}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One function's artists and stage (AProduction, TW-64): who performs and when, what has to be there and working by the
 * time it is needed, and beside them what AMPM pays and how the acts travel.
 *
 *   <FunctionStage projectId={projectId} entry={entry} fees={fees} may={may} now={now} open={setSheet} />
 */
export function FunctionStage(props: FunctionProductionProps) {
  const { entry, fees } = props;
  const acts = entry.artists.filter(isComing);
  const hasFees = fees !== null && acts.length > 0;
  const hasSide = hasFees || acts.some(({ travel }) => travel !== null);
  return (
    <View className="gap-6 lg:gap-8" testID={`production-of-${entry.function.id}`}>
      <Standing entry={entry} />
      {/* One layout with the side or without: what the acts are paid comes later, and must not fold a row shut. */}
      <PageColumns
        look="close"
        ratio={1.8}
        isWholeAlone
        main={
          <>
            <Acts {...props} />
            <Things {...props} />
          </>
        }
        side={
          hasSide ? (
            <>
              {hasFees ? <FeesPanel acts={acts} fees={fees} /> : null}
              <TravelPanel acts={acts} />
            </>
          ) : null
        }
      />
    </View>
  );
}
