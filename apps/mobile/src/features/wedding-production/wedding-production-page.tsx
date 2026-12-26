import { useState } from "react";

import { useArtistFees, useMe, useProduction } from "@ampm/api-client";
import type { Money, WeddingProduction, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { PartHeading } from "@/features/shown-versions/part-heading";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ActSheet } from "./act-sheet";
import { FeeSheet } from "./fee-sheet";
import { FunctionProductionPanel, type ProductionSheet } from "./function-production";
import { productionWords } from "./production.format";
import { RemoveSheet } from "./remove-sheet";
import { ThingSheet } from "./thing-sheet";
import { useProductionPermissions, type ProductionPermissions } from "./use-production-permissions";

const TITLE = "Artists and stage";

export interface WeddingProductionPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const ProductionLoading = () => (
  <Stack gap={4.5} testID="production-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-72 w-full rounded-3xl" />
  </Stack>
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

function Functions({
  wedding,
  data,
}: WeddingProductionPageProps & { readonly data: WeddingProduction }) {
  const projectId = wedding.id;
  const may = useProductionPermissions(wedding);
  const fees = useFees(projectId, may.canReadFees);
  const [open, setOpen] = useState<ProductionSheet | null>(null);
  const now = new Date();
  return (
    <Stack gap={4.5} testID="wedding-production">
      <PartHeading title={TITLE} standing={productionWords(data.functions)} />
      {data.functions.map((entry) => (
        <FunctionProductionPanel
          key={entry.function.id}
          {...{ projectId, entry, fees, may, now, open: setOpen }}
        />
      ))}
      <Sheets {...{ projectId, data, may, open, onClose: () => setOpen(null) }} />
    </Stack>
  );
}

function OpenProduction({ wedding }: WeddingProductionPageProps) {
  const { data, isError, error, refetch } = useProduction(wedding.id);
  if (!data) {
    if (!isError) return <ProductionLoading />;
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  if (data.functions.length === 0) return <NoFunctions projectId={wedding.id} />;
  return <Functions wedding={wedding} data={data} />;
}

/**
 * TW-64, who performs at a wedding's functions and what each stage needs (AC-13.4, D-405): slots, who comes, their
 * papers, and what is ordered, delivered, up and tested.
 *
 *   <WeddingProductionPage wedding={wedding} />
 */
export function WeddingProductionPage({ wedding }: WeddingProductionPageProps) {
  const { canOpen } = useProductionPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <ProductionLoading />;
  if (!canOpen) {
    return <EmptyState icon="lock" title="Artists and the stage aren’t part of your role" />;
  }
  return <OpenProduction wedding={wedding} />;
}
