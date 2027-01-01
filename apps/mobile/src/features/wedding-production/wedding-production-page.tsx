import { useState } from "react";
import { View } from "react-native";

import { useArtistFees, useMe, useProduction } from "@ampm/api-client";
import type {
  FunctionProduction,
  Money,
  WeddingProduction,
  WeddingProjectStaffView,
} from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton } from "@ampm/ui";

import { FunctionChips } from "@/features/wedding-readiness/function-chips";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ActSheet } from "./act-sheet";
import { FeeSheet } from "./fee-sheet";
import { FunctionStage, type ProductionSheet } from "./function-production";
import { firstOfProduction, isWaiting, productionWords } from "./production.format";
import { RemoveSheet } from "./remove-sheet";
import { ThingSheet } from "./thing-sheet";
import { useProductionPermissions, type ProductionPermissions } from "./use-production-permissions";

export interface WeddingProductionPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const Loading = () => (
  <View className="gap-9" testID="production-loading">
    <Skeleton className="h-12 w-3/5 rounded-md" />
    <Skeleton className="h-72 w-full rounded-md" />
  </View>
);

/** A wedding with no function to perform at. */
function NoFunctions({ projectId }: { readonly projectId: string }) {
  const { href, onPress } = usePageLink()(weddingFunctionsHref(projectId));
  return (
    <EmptyState
      icon="party"
      title="No functions yet"
      description="Add the wedding’s functions first. Who performs at each one, and what the stage needs, is kept here."
      action={{ label: "Open functions", variant: "secondary", href, onPress }}
      testID="production-none"
    />
  );
}

interface SheetsProps {
  readonly projectId: string;
  readonly data: WeddingProduction;
  readonly may: ProductionPermissions;
  readonly open: ProductionSheet | null;
  readonly onClose: () => void;
}

function Sheets({ projectId, data: { people, vendors }, may, open, onClose }: SheetsProps) {
  const at = { projectId, onClose };
  return (
    <>
      {may.canWriteActs ? (
        <ActSheet {...at} vendors={vendors} target={open?.sheet === "act" ? open.target : null} />
      ) : null}
      {may.canWriteThings ? (
        <ThingSheet
          {...at}
          people={people}
          vendors={vendors}
          target={open?.sheet === "thing" ? open.target : null}
        />
      ) : null}
      {may.canWriteFees ? (
        <FeeSheet {...at} target={open?.sheet === "fee" ? open.target : null} />
      ) : null}
      {may.canWriteActs ? (
        <RemoveSheet {...at} target={open?.sheet === "remove" ? open.target : null} />
      ) : null}
    </>
  );
}

/** What each act is paid by its id; null for whoever may not know, and while it is not there yet. */
function useFees(projectId: string, isTheirs: boolean): ReadonlyMap<string, Money> | null {
  const { data } = useArtistFees(projectId, { enabled: isTheirs });
  return data ? new Map(data.items.map(({ artistId, fee }) => [artistId, fee])) : null;
}

/** Which function shows: the one chosen, or the first where somebody is waited for. */
function useShown(functions: WeddingProduction["functions"], now: Date) {
  const [chosenId, onShow] = useState<string | null>(null);
  // Found once: booking its last act must not turn the page to another function.
  const [firstId, setFirstId] = useState<string | undefined>();
  if (firstId === undefined && functions.length > 0) setFirstId(firstOfProduction(functions, now));
  const shownId = chosenId ?? firstId;
  return {
    entry: functions.find(({ function: { id } }) => id === shownId) ?? functions[0],
    onShow,
  };
}

interface AddSomeoneProps {
  readonly entry: FunctionProduction;
  readonly open: (sheet: ProductionSheet) => void;
}

const AddSomeone = ({ entry: { function: fn }, open }: AddSomeoneProps) => (
  <Button
    accessibilityLabel={`Add someone to the ${fn.name}`}
    onPress={() => open({ sheet: "act", target: { function: fn, act: "new" } })}
    testID={`acts-of-${fn.id}-add`}
  >
    Add someone
  </Button>
);

interface FunctionsProps extends WeddingProductionPageProps {
  readonly data: WeddingProduction;
  readonly entry: FunctionProduction;
  readonly onShow: (functionId: string) => void;
  readonly open: (sheet: ProductionSheet) => void;
}

/** The functions to choose from, and the artists and the stage of the one that shows. */
function Functions({ wedding, data, entry, onShow, open }: FunctionsProps) {
  const projectId = wedding.id;
  const may = useProductionPermissions(wedding);
  const fees = useFees(projectId, may.canReadFees);
  const now = new Date();
  const shownId = entry.function.id;
  return (
    <View className="gap-6 lg:gap-8" testID="wedding-production">
      <FunctionChips
        functions={data.functions.map((it) => ({
          id: it.function.id,
          name: it.function.name,
          isWaiting: isWaiting(it, now),
        }))}
        shownId={shownId}
        onShow={onShow}
        testID="production-functions"
      />
      <FunctionStage key={shownId} {...{ projectId, entry, fees, may, now, open }} />
    </View>
  );
}

function OpenProduction({ wedding }: WeddingProductionPageProps) {
  const projectId = wedding.id;
  const { data, isError, error, refetch } = useProduction(projectId);
  const may = useProductionPermissions(wedding);
  const [open, setOpen] = useState<ProductionSheet | null>(null);
  const { entry, onShow } = useShown(data?.functions ?? [], new Date());
  const said = data ? productionWords(data.functions) : null;
  const canAdd = entry !== undefined && may.canWriteActs;
  const again = (
    <SectionError title="Artists and stage" error={error} onRetry={() => void refetch()} />
  );
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="production"
        line={[weddingDays(wedding), said].filter(Boolean).join(". ")}
        actions={canAdd ? <AddSomeone entry={entry} open={setOpen} /> : undefined}
      />
      {data ? (
        entry ? (
          <Functions {...{ wedding, data, entry, onShow }} open={setOpen} />
        ) : (
          <NoFunctions projectId={projectId} />
        )
      ) : isError ? (
        again
      ) : (
        <Loading />
      )}
      {data ? <Sheets {...{ projectId, data, may, open }} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/**
 * TW-64, who performs at a wedding's functions and what each stage needs (AProduction, AC-13.4, D-405), a function at a
 * time: slots, who comes, their papers, and what is ordered, delivered, up and tested.
 *
 *   <WeddingProductionPage wedding={wedding} />
 */
export function WeddingProductionPage({ wedding }: WeddingProductionPageProps) {
  const { canOpen } = useProductionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenProduction wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="production" />
      {isKnown ? (
        <EmptyState icon="lock" title="Artists and the stage aren’t part of your role" />
      ) : (
        <Loading />
      )}
    </>
  );
}
