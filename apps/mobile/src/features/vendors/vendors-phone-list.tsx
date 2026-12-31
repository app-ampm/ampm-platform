import { Pressable, View } from "react-native";

import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import { Card, cn, focusRingStyles, pagePress, pressableRowStyles, Stack, Text } from "@ampm/ui";

import { ListPart } from "@/components/list-part";
import { PickMark } from "@/components/pick-mark";
import { RowList } from "@/components/row-list";

import { VendorCover } from "./vendor-cover";
import { papersToLookAt } from "./vendor-papers";
import { vendorRowLabel, type VendorsListProps } from "./vendor-picking";
import {
  nextJobWords,
  papersWords,
  vendorDaysAnswer,
  vendorPlace,
  vendorStatusWords,
  vendorWork,
} from "./vendors.format";

interface RowProps extends Omit<VendorsListProps, "vendors" | "work"> {
  readonly vendor: VendorListItem;
  readonly work: VendorWorkSummary | undefined;
  /** Says what its papers are waiting for, rather than its next job. */
  readonly isAboutPapers?: boolean | undefined;
  readonly isFirst: boolean;
}

/** What they do and where, whether they are free on the days asked about, and where AMPM stands with them or what its papers wait for. */
function VendorWords({ vendor, work, isAboutPapers }: Omit<RowProps, "linkTo" | "isFirst">) {
  const days = vendorDaysAnswer(vendor);
  const next = work ? nextJobWords(work, new Date()) : null;
  const status = vendorStatusWords(vendor.status);
  const papers = isAboutPapers && work ? papersWords(work) : null;
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text weight="extrabold">{vendor.name}</Text>
      <Text tone="muted" className="text-sm">
        {[vendorWork(vendor), vendorPlace(vendor)].filter(Boolean).join(", ")}
      </Text>
      {days ? <Text weight="bold" className="text-sm">{`${days.label} on those days`}</Text> : null}
      {papers ? (
        <Text weight="bold" className="text-sm text-alert">
          {papers}
        </Text>
      ) : null}
      {papers ? null : (
        <Text className={cn("text-sm", status.tone === "danger" && "text-alert")}>
          {next ? `${status.label}, next job ${next}` : status.label}
        </Text>
      )}
    </View>
  );
}

function VendorRow({ vendor, work, linkTo, picking, isAboutPapers, isFirst }: RowProps) {
  const press = picking
    ? { onPress: () => picking.onToggle(vendor.id), accessibilityRole: "button" as const }
    : pagePress(linkTo(vendor.id));
  const spoken = new Map(work ? [[vendor.id, work]] : []);
  return (
    <Pressable
      accessibilityLabel={vendorRowLabel(vendor, { picking, work: spoken })}
      {...press}
      className={cn(
        "flex-row items-center gap-3 py-3",
        !isFirst && "border-t border-subtle",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`vendor-row-${vendor.id}`}
    >
      {picking ? (
        <PickMark isPicked={picking.picked.includes(vendor.id)} />
      ) : (
        <VendorCover vendor={vendor} className="h-13 w-13 rounded-lg" isSmall />
      )}
      <VendorWords vendor={vendor} work={work} isAboutPapers={isAboutPapers} />
    </Pressable>
  );
}

export interface VendorsPhoneListProps extends VendorsListProps {
  /** Whether every vendor is asked for: only then do those with papers to look at come first. */
  readonly isWhole: boolean;
}

/**
 * The vendors on a phone, in the team's new look: whose contract for the next wedding is not signed, then everyone.
 *
 *   <VendorsPhoneList vendors={page.items} work={work} linkTo={linkTo} isWhole />
 */
export function VendorsPhoneList({ vendors, work, isWhole, ...rest }: VendorsPhoneListProps) {
  const papers = isWhole && work && !rest.picking ? papersToLookAt(vendors, work) : [];
  const rows = (its: readonly VendorListItem[], isAboutPapers = false) =>
    its.map((vendor, index) => (
      <VendorRow
        key={vendor.id}
        vendor={vendor}
        work={work?.get(vendor.id)}
        {...rest}
        isAboutPapers={isAboutPapers}
        isFirst={index === 0}
      />
    ));
  const others = vendors.filter((vendor) => !papers.includes(vendor));
  if (papers.length === 0) {
    return (
      <View testID="vendors-rows">
        <RowList>{rows(others)}</RowList>
      </View>
    );
  }
  return (
    <Stack gap={5} testID="vendors-rows">
      <ListPart title="Papers to look at" testID="vendors-papers">
        <Card tone="paper" padding="none" className="px-3.5">
          <RowList>{rows(papers, true)}</RowList>
        </Card>
      </ListPart>
      {others.length > 0 ? (
        <ListPart title="Everyone else">
          <RowList>{rows(others)}</RowList>
        </ListPart>
      ) : null}
    </Stack>
  );
}
