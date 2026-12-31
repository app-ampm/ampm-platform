import { useClientPayments } from "@ampm/api-client";
import { clientAmount, formatAmount, siteOf, type GalleryLink } from "@ampm/core";
import { ListItem, Section, Text, type PageLink } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { familyAccount } from "@/features/own-weddings/family-money";
import {
  familyDesignsHref,
  familyFilesHref,
  weddingBudgetHref,
} from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";

import { useOpenGallery } from "./use-open-gallery";
import { useStatement } from "./use-statement";

interface KeepRowProps {
  readonly title: string;
  readonly line: string;
  /** What a press does: "Open", "Look", "Download". */
  readonly does: string;
  readonly page: PageLink | { readonly onPress: () => void };
  readonly testID: string;
}

function KeepRow({ title, line, does, page, testID }: KeepRowProps) {
  return (
    <ListItem
      tone="plain"
      title={title}
      subtitle={line}
      trailing={<Text className="text-sm">{does}</Text>}
      showChevron
      {...page}
      accessibilityLabel={`${title}, ${line}. ${does}`}
      testID={testID}
    />
  );
}

/** What it came to: the closing statement to keep once there is one, its lines on the budget's page before. */
function AccountRow({ projectId }: { readonly projectId: string }) {
  const link = usePageLink();
  const payments = useClientPayments(projectId).data;
  const statement = useStatement(projectId);
  const account = payments ? familyAccount(payments.milestones) : null;
  if (!account) return null;
  return (
    <KeepRow
      title="Final account"
      line={`${formatAmount(clientAmount(account.billed))}, ${account.chip.label.toLowerCase()}`}
      does={statement.isReady ? "Download" : "Look"}
      page={statement.isReady ? { onPress: statement.open } : link(weddingBudgetHref(projectId))}
      testID="keep-account"
    />
  );
}

export interface KeepTheseProps {
  readonly projectId: string;
  readonly gallery: GalleryLink | null;
}

/**
 * What a family takes with them from a wedding AMPM has closed (AWedClosed, CP-41): the photos on the photographer's own
 * site, their files, the designs and what it came to.
 *
 *   <KeepThese projectId={wedding.id} gallery={after.gallery} />
 */
export function KeepThese({ projectId, gallery }: KeepTheseProps) {
  const link = usePageLink();
  const openGallery = useOpenGallery();
  return (
    <Section title="Keep these" testID="keep-these">
      <RowList>
        {gallery ? (
          <KeepRow
            title="Your photos"
            line={`Opens ${siteOf(gallery.url)}`}
            does="Open"
            page={{ onPress: () => openGallery(gallery.url) }}
            testID="photos-open"
          />
        ) : null}
        <KeepRow
          title="Your files"
          line="Everything AMPM shared with you"
          does="Open"
          page={link(familyFilesHref(projectId))}
          testID="keep-files"
        />
        <KeepRow
          title="Your designs"
          line="Every version you approved"
          does="Look"
          page={link(familyDesignsHref(projectId))}
          testID="keep-designs"
        />
        <AccountRow projectId={projectId} />
      </RowList>
    </Section>
  );
}
