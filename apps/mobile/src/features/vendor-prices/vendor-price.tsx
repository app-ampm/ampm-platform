import { useState } from "react";

import type {
  VendorOptionItem,
  VendorProposalItem,
  VendorQuote,
  WeddingProjectStaffView,
} from "@ampm/core";
import { SectionError, Skeleton } from "@ampm/ui";

import { PriceAnswerSheet } from "./price-answer-sheet";
import type { PriceAsking } from "./price-buttons";
import type { PriceTarget } from "./price-form";
import { PricePanel } from "./price-panel";
import { SharePriceSheet } from "./share-price-sheet";
import { TakeBackSheet } from "./take-back-sheet";
import { useVendorPricePermissions, type PriceRights } from "./use-vendor-price-permissions";
import { useWeddingPrices } from "./use-wedding-prices";

export interface VendorPriceProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  /** Every vendor of the wedding: those for the same work can share a line of the budget. */
  readonly options: readonly VendorOptionItem[];
}

interface LoadedProps extends VendorPriceProps {
  /** Every version for every vendor of the wedding. */
  readonly versions: readonly VendorProposalItem[];
  readonly own: readonly VendorProposalItem[];
  readonly quotes: readonly VendorQuote[];
}

/** What stands in its fields on the page: the draft for who may change it, or the version somebody began to write. */
function targetOf(
  { option, own, quotes }: LoadedProps,
  rights: PriceRights,
  isBeginning: boolean,
): PriceTarget | null {
  const [newest] = own;
  if (rights.canEdit && newest?.status === "draft") {
    return { option, quotes, version: newest, isNew: false };
  }
  return rights.canWrite && isBeginning ? { option, quotes, version: newest, isNew: true } : null;
}

interface AskingProps extends LoadedProps {
  readonly rights: PriceRights;
  readonly asking: PriceAsking | null;
  readonly onClose: () => void;
}

/** Sharing the draft, and what can be done about the version that waits for the family. */
function PriceSheets(props: AskingProps) {
  const { wedding, option, options, versions, own, rights, asking, onClose } = props;
  const draft = own.find(({ status }) => status === "draft");
  const waiting = own.find(({ status }) => status === "shared");
  return (
    <>
      {draft && rights.canShare ? (
        <SharePriceSheet
          {...{ wedding, option, options, versions, draft }}
          isOpen={asking === "share"}
          onClose={onClose}
        />
      ) : null}
      {waiting ? (
        <TakeBackSheet
          projectId={wedding.id}
          vendorName={option.vendor.name}
          version={waiting}
          isOpen={asking === "take-back"}
          onClose={onClose}
        />
      ) : null}
      {waiting?.approvalId && rights.canRecord ? (
        <PriceAnswerSheet
          wedding={wedding}
          approvalId={waiting.approvalId}
          isOpen={asking === "answer"}
          onClose={onClose}
        />
      ) : null}
    </>
  );
}

/** The price, written on the page itself, and what its buttons open over it, one at a time. */
function LoadedPrice(props: LoadedProps) {
  const { wedding, option, own } = props;
  const [asking, setAsking] = useState<PriceAsking | null>(null);
  const [isBeginning, setBeginning] = useState(false);
  const rights = useVendorPricePermissions(wedding).rightsOn(option, own);
  return (
    <>
      <PricePanel
        {...{ wedding, option, rights }}
        versions={own}
        target={targetOf(props, rights, isBeginning)}
        onAsk={(next) => (next === "write" ? setBeginning(true) : setAsking(next))}
        onWritten={() => setBeginning(false)}
      />
      <PriceSheets {...props} {...{ rights, asking }} onClose={() => setAsking(null)} />
    </>
  );
}

/**
 * What the family pays for a vendor's work, on the vendor's page (TW-39, D-332): written, shared, answered and
 * written again, version by version. Nothing for someone who reads no prices.
 *
 *   <VendorPrice wedding={wedding} option={option} options={options} />
 */
export function VendorPrice(props: VendorPriceProps) {
  const { wedding, option } = props;
  const prices = useWeddingPrices(wedding);
  const { readsPrices, readsQuotes, proposals, quotes, versions } = prices;
  if (!readsPrices) return null;
  if (proposals.isError) {
    return (
      <SectionError
        title="What the family pays"
        error={proposals.error}
        onRetry={() => void proposals.refetch()}
      />
    );
  }
  // A new price starts from the vendor's newest quote, so the form waits for those too.
  if (proposals.isPending || (readsQuotes && quotes.isPending)) {
    return <Skeleton className="h-48 w-full" testID="vendor-price-loading" />;
  }
  return (
    <LoadedPrice
      {...props}
      versions={versions}
      own={prices.versionsOf(option.id)}
      quotes={prices.quotesOf(option.id)}
    />
  );
}
