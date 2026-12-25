import { useState } from "react";

import { useGuestLinks } from "@ampm/api-client";
import type { GuestLink, GuestLinkState } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  SegmentedControl,
  Skeleton,
  Stack,
  StatusChip,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useGoToSignIn } from "@/navigation/sign-in";

import { linkChip, linkName, openedWords } from "./guest-links.format";
import { LinkRow } from "./link-row";
import { LinkSheet } from "./link-sheet";

const STATES = [
  { value: "open", label: "Open" },
  { value: "expired", label: "Ran out" },
  { value: "stopped", label: "Stopped" },
] as const satisfies readonly { readonly value: GuestLinkState; readonly label: string }[];

const NONE: Readonly<Record<GuestLinkState, string>> = {
  open: "A household gets its link with its invitation, or from its own page.",
  expired: "Every link still opens.",
  stopped: "Nobody has stopped a link.",
};

interface ListProps {
  readonly projectId: string;
  readonly state: GuestLinkState;
}

interface RowsProps {
  readonly projectId: string;
  readonly links: readonly GuestLink[];
}

function LinkRows({ projectId, links }: RowsProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const now = new Date();
  return (
    <>
      <RowList>
        {links.map((link) => {
          const title = linkName(link);
          const line = openedWords(link, now);
          const chip = linkChip(link, now);
          return (
            <LinkRow
              key={link.id}
              title={title}
              line={line}
              spoken={[title, line, chip.label].join(". ")}
              end={<StatusChip {...chip} size="sm" />}
              onPress={() => setOpenId(link.id)}
              testID={`link-${link.id}`}
            />
          );
        })}
      </RowList>
      <LinkSheet
        projectId={projectId}
        link={links.find(({ id }) => id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

function LinkList({ projectId, state }: ListProps) {
  const goToSignIn = useGoToSignIn();
  const links = useGuestLinks(projectId, { kind: "household", state });
  if (links.isPending) return <Skeleton className="h-56 w-full" testID="home-links-loading" />;
  if (links.isError) {
    return (
      <QueryErrorState
        error={links.error}
        onRetry={links.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the links" }}
      />
    );
  }
  if (links.items.length === 0) {
    return (
      <EmptyState
        icon="share"
        title="None here"
        description={NONE[state]}
        testID="home-links-none"
      />
    );
  }
  return (
    <Stack gap={3}>
      <LinkRows projectId={projectId} links={links.items} />
      <LoadMore
        hasMore={links.hasMore}
        loading={links.isLoadingMore}
        failed={links.loadMoreError}
        onLoadMore={links.loadMore}
        testID="home-links-more"
      />
    </Stack>
  );
}

/**
 * The households' own links (TW-54), those that open first: how often each was opened, and until when it opens.
 *
 *   <HouseholdLinks projectId={projectId} />
 */
export function HouseholdLinks({ projectId }: { readonly projectId: string }) {
  const [state, setState] = useState<GuestLinkState>("open");
  return (
    <Panel title="Household links" testID="household-links">
      <SegmentedControl
        accessibilityLabel="Which links"
        options={STATES}
        value={state}
        onChange={(value) => setState(STATES.find((each) => each.value === value)?.value ?? "open")}
        testID="home-links-state"
      />
      <LinkList key={state} projectId={projectId} state={state} />
    </Panel>
  );
}
