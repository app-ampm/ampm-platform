import type { VendorOptionItem, VendorProposalItem, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { EarlierVersions } from "./earlier-versions";
import { PriceButtons, type PriceAsking } from "./price-buttons";
import { PriceDetails } from "./price-details";
import { PriceFile } from "./price-file";
import type { PriceRights } from "./use-vendor-price-permissions";
import { versionStanding } from "./vendor-prices.format";

export interface PricePanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  /** The vendor's own, the newest first. */
  readonly versions: readonly VendorProposalItem[];
  readonly rights: PriceRights;
  readonly onAsk: (asking: PriceAsking) => void;
}

/** The way to the line of the budget a price is for. */
function OpenLine({
  wedding,
  version,
}: Pick<PricePanelProps, "wedding"> & { readonly version: VendorProposalItem }) {
  const link = usePageLink();
  const { canOpen } = useBudgetPermissions(wedding);
  const { budgetLine } = version;
  if (!budgetLine || !canOpen) return null;
  return (
    <Row>
      <Button
        variant="secondary"
        size="sm"
        iconEnd="arrow-right"
        {...link(weddingBudgetLineHref(wedding.id, budgetLine.id))}
        accessibilityLabel={`Open “${budgetLine.title}” in the budget`}
        testID="price-line"
      >
        Open its line in the budget
      </Button>
    </Row>
  );
}

function Newest({
  wedding,
  option,
  versions,
  rights,
  version,
}: PricePanelProps & { readonly version: VendorProposalItem }) {
  const comment = version.answer?.comment;
  return (
    <>
      <PriceDetails version={version} />
      <Stack gap={1.5}>
        <Text testID="price-standing">{versionStanding(versions, option, new Date())}</Text>
        {comment ? <Text className="text-lg">{`“${comment}”`}</Text> : null}
      </Stack>
      <PriceFile
        projectId={wedding.id}
        version={version}
        canAttach={rights.canEdit && version.status === "draft"}
      />
      <OpenLine wedding={wedding} version={version} />
    </>
  );
}

/**
 * What the family is asked to pay for a vendor's work (TW-39, D-332): the newest version as they read it, where it
 * stands with them and in their words, what comes next, and every version before it.
 *
 *   <PricePanel wedding={wedding} option={option} versions={versions} rights={rights} onAsk={setAsking} />
 */
export function PricePanel(props: PricePanelProps) {
  const { wedding, option, versions, rights, onAsk } = props;
  const [newest, ...earlier] = versions;
  return (
    <Panel title="What the family pays" testID="vendor-price">
      <Stack gap={4}>
        {newest ? (
          <Newest {...props} version={newest} />
        ) : (
          <Text tone="muted">
            {rights.canWrite
              ? "No price yet. Write one, and share it with the family for their yes."
              : "No price yet."}
          </Text>
        )}
        <PriceButtons versions={versions} rights={rights} onAsk={onAsk} />
        <EarlierVersions projectId={wedding.id} option={option} versions={earlier} />
      </Stack>
    </Panel>
  );
}
