import { useVendorProposalFileLink } from "@ampm/api-client";
import type { VendorOptionItem, VendorProposalItem } from "@ampm/core";
import { InternalFigure, ListItem, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";

import { costWords, earlierStanding, versionChip, versionName } from "./vendor-prices.format";

interface EarlierProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
}

function EarlierVersion({
  projectId,
  option,
  version,
}: EarlierProps & { readonly version: VendorProposalItem }) {
  const link = useVendorProposalFileLink(projectId);
  const cost = costWords(version);
  const name = versionName(version);
  const comment = version.answer?.comment;
  return (
    <ListItem
      tone="plain"
      title={name}
      subtitle={earlierStanding(version, option, new Date())}
      footer={
        <>
          <StatusMark {...versionChip(version)} />
          {cost ? <InternalFigure>{cost}</InternalFigure> : null}
          {comment ? <Text className="w-full text-md">{`“${comment}”`}</Text> : null}
        </>
      }
      trailing={
        version.hasFile ? (
          <OpenLinkButton link={link} id={version.id} inBrowser name={`the file of ${name}`} />
        ) : undefined
      }
      testID={`price-version-${version.versionNumber}`}
    />
  );
}

/** Every version before the newest, each as it was: what the family said of it is never written over (AC-09.2). */
export function EarlierVersions({
  versions,
  ...of
}: EarlierProps & { readonly versions: readonly VendorProposalItem[] }) {
  if (versions.length === 0) return null;
  return (
    <Stack gap={1.5} testID="price-earlier">
      <Text variant="label">Earlier versions</Text>
      <RowList>
        {versions.map((version) => (
          <EarlierVersion key={version.id} {...of} version={version} />
        ))}
      </RowList>
    </Stack>
  );
}
