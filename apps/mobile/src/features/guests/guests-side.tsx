import { useState } from "react";

import { useGuestLinks, useHomesToCall } from "@ampm/api-client";
import type { GuestLink } from "@ampm/core";
import { Button, copyText, politeLiveRegion, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { guestLinksHref, linkName, openedWords } from "@/features/guest-links/guest-links.format";
import { usePageLink } from "@/navigation/use-page-link";

import { householdsWords } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

interface SideProps {
  readonly projectId: string;
}

/** One link many share, and the button that copies it. */
function SharedLinkRow({ link }: { readonly link: GuestLink }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const { url } = link;
  const copy = copyText;
  const name = linkName(link);
  return (
    <Stack gap={2} className="flex-row flex-wrap items-center justify-between py-3">
      <Stack className="min-w-32 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {name}
        </Text>
        <Text tone="muted" className="text-sm" {...politeLiveRegion()}>
          {copied === null
            ? openedWords(link, new Date())
            : copied
              ? "Copied"
              : "It could not be copied"}
        </Text>
      </Stack>
      {copy && url !== null ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => void copy(url).then(setCopied)}
          accessibilityLabel={`Copy the link for ${name}`}
          testID={`guests-link-${link.id}`}
        >
          Copy link
        </Button>
      ) : null}
    </Stack>
  );
}

/** The links a family group or a printed card carries. */
function InvitationLinks({ projectId }: SideProps) {
  const link = usePageLink();
  const shared = useGuestLinks(projectId, { kind: "shared", state: "open" });
  if (shared.isPending || shared.isError) return null;
  return (
    <Panel title="Invitation links" testID="guests-shared-links">
      {shared.items.length > 0 ? (
        <RowList>
          {shared.items.map((each) => (
            <SharedLinkRow key={each.id} link={each} />
          ))}
        </RowList>
      ) : (
        <Text className="text-md">No link for a family group yet.</Text>
      )}
      <Button
        variant="link"
        size="sm"
        className="self-start"
        {...link(guestLinksHref(projectId, "shared"))}
        testID="guests-links-all"
      >
        See every link
      </Button>
    </Panel>
  );
}

/** The households a call has to reach, once there are any. */
function HomesToCall({ projectId }: SideProps) {
  const link = usePageLink();
  const homes = useHomesToCall(projectId, "now").first?.counts.now ?? 0;
  if (homes === 0) return null;
  return (
    <Panel tone="ivory" title={`${householdsWords(homes)} to call`} testID="guests-to-call">
      <Text className="text-md">
        They haven’t answered their messages, or no message reached them. Write down what they say.
      </Text>
      <Button
        variant="ink"
        className="self-start"
        {...link(guestLinksHref(projectId, "calls"))}
        testID="guests-calls"
      >
        See the calls
      </Button>
    </Panel>
  );
}

/**
 * Beside the guests at a desk (AGuests): the links to give out, whom to call, and who else reads the list. Each part is
 * only there for whoever may open the page it leads to.
 *
 *   <GuestsSide projectId={projectId} />
 */
export function GuestsSide({ projectId }: SideProps) {
  const { links, calls, needs } = useGuestPermissions();
  return (
    <>
      {links.canRead ? <InvitationLinks projectId={projectId} /> : null}
      {calls.canRead ? <HomesToCall projectId={projectId} /> : null}
      <Text tone="muted" className="text-sm">
        {needs.canRead ? "Allergies are on each household’s own page. " : ""}
        The family reads this list, and changes nothing on it.
      </Text>
    </>
  );
}
