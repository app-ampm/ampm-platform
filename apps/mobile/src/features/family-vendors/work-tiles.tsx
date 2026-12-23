import { View } from "react-native";

import { Card, Grid, Row, StatusChip, Text } from "@ampm/ui";

import { VendorCover } from "@/features/vendors/vendor-cover";
import { usePageLink } from "@/navigation/use-page-link";

import { chooseVendorHref, familyVendorHref } from "../own-weddings/own-wedding.format";
import { workWords } from "./family-vendors.format";
import { needsReader, type FamilyWork } from "./family-works";

interface WorkTileProps {
  readonly projectId: string;
  readonly work: FamilyWork;
  /** The one thing that needs them: gold, one on the page. */
  readonly isMain: boolean;
}

/** The one they chose opens its own page, and the only one there is; several, those side by side. */
function tileHref({ projectId, work: { key, chosen, open } }: WorkTileProps) {
  const alone = chosen ?? (open.length === 1 ? open[0] : undefined);
  return alone ? familyVendorHref(projectId, alone.option.id) : chooseVendorHref(projectId, key);
}

function WorkTile(props: WorkTileProps) {
  const { work, isMain } = props;
  const link = usePageLink();
  const { line, chip } = workWords(work, new Date());
  const { category, function: at } = work;
  const face = (work.chosen ?? work.open[0])?.option.vendor;
  const vendor = { name: face?.name ?? "", coverUrl: face?.coverUrl ?? null };
  return (
    <Card
      tone={isMain ? "gold" : work.standing === "looking" ? "night" : "paper"}
      padding="none"
      {...link(tileHref(props))}
      accessibilityLabel={[category.name, at?.name, line, chip.label].filter(Boolean).join(", ")}
      className="grow flex-row overflow-hidden rounded-3xl"
      testID={`vendor-work-${category.id}`}
    >
      <VendorCover
        vendor={{ ...vendor, primaryCategory: category }}
        className="h-full min-h-40 w-36"
      />
      <View className="min-w-0 flex-1 gap-1 px-5.5 py-5">
        <Text variant="heading" className="text-2xl">
          {category.name}
        </Text>
        {at ? <Text weight="semibold">{at.name}</Text> : null}
        <Text tone={isMain ? "primary" : "muted"}>{line}</Text>
        <Row className="mt-auto pt-2.5">
          <StatusChip {...chip} wraps />
        </Row>
      </View>
    </Card>
  );
}

export interface WorkTilesProps {
  readonly projectId: string;
  readonly works: readonly FamilyWork[];
}

/** A tile for each kind of work, what needs them first (Portal-Vendors). */
export function WorkTiles({ projectId, works }: WorkTilesProps) {
  const main = works.find(needsReader);
  return (
    <Grid columns={{ md: 2, lg: 3 }}>
      {works.map((work) => (
        <WorkTile key={work.key} projectId={projectId} work={work} isMain={work === main} />
      ))}
    </Grid>
  );
}
