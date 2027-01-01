import type { VendorOptionItem, VendorProposalItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, Section, Stack, Text } from "@ampm/ui";

import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { EarlierVersions } from "./earlier-versions";
import { PriceButtons, type PriceAsking } from "./price-buttons";
import { PriceDetails } from "./price-details";
import { PriceEditor } from "./price-editor";
import { PriceFile } from "./price-file";
import type { PriceTarget } from "./price-form";
import type { PriceRights } from "./use-vendor-price-permissions";
import { VersionStanding } from "./version-standing";

export interface PricePanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  /** The vendor's own, the newest first. */
  readonly versions: readonly VendorProposalItem[];
  readonly rights: PriceRights;
  readonly onAsk: (asking: PriceAsking) => void;
  /** What is being written on the page: the draft, or a version that is begun; null while nothing is. */
  readonly target: PriceTarget | null;
  /** Leaves a version that was being begun, or shows it once it is there. */
  readonly onWritten: () => void;
}

/** The way to the line of the budget a price is for. */
function OpenLine({
  wedding,
  version,
}: Pick<PricePanelProps, "wedding"> & { readonly version: VendorProposalItem | undefined }) {
  const link = usePageLink();
  const { canOpen } = useBudgetPermissions(wedding);
  const budgetLine = version?.budgetLine;
  if (!budgetLine || !canOpen) return null;
  return (
    <Button
      variant="link"
      size="sm"
      {...link(weddingBudgetLineHref(wedding.id, budgetLine.id))}
      accessibilityLabel={`Open “${budgetLine.title}” in the budget`}
      testID="price-line"
    >
      In the budget
    </Button>
  );
}

/** The newest version as the family reads it, and what comes next. */
function Standing({ wedding, option, versions, rights, onAsk }: PricePanelProps) {
  const [newest] = versions;
  return (
    <Stack gap={4.5}>
      {newest ? (
        <>
          <PriceDetails version={newest} />
          <VersionStanding versions={versions} option={option} />
          <PriceFile projectId={wedding.id} version={newest} canAttach={false} />
        </>
      ) : (
        <Text tone="muted">
          {rights.canWrite
            ? "No price yet. Write one, and share it with the family for their yes."
            : "No price yet."}
        </Text>
      )}
      <PriceButtons versions={versions} rights={rights} onAsk={onAsk} />
    </Stack>
  );
}

/**
 * What the family is asked to pay for a vendor's work (AOfferEdit, TW-39, D-332): a draft in its fields for who writes
 * it, else the newest version as the family reads it, where it stands with them and what comes next; and every version
 * before it.
 *
 *   <PricePanel wedding={wedding} option={option} versions={versions} rights={rights} onAsk={setAsking} … />
 */
export function PricePanel(props: PricePanelProps) {
  const { wedding, option, versions, rights, onAsk, target, onWritten } = props;
  const [newest, ...before] = versions;
  return (
    <Section
      title="What the family pays"
      trailing={<OpenLine wedding={wedding} version={newest} />}
      testID="vendor-price"
    >
      {target ? (
        <PriceEditor
          key={target.isNew ? "new" : target.version?.id}
          {...{ wedding, target, versions, rights }}
          isMain={option.presentedAt !== null}
          onShare={() => onAsk("share")}
          onBegun={onWritten}
          onCancel={onWritten}
        />
      ) : (
        <Standing {...props} />
      )}
      {/* While the next version is written, the last one is among those before it. */}
      <EarlierVersions
        projectId={wedding.id}
        option={option}
        versions={target?.isNew ? versions : before}
      />
    </Section>
  );
}
