import { useState } from "react";

import { useGuestLinks } from "@ampm/api-client";
import type { GuestLinkState } from "@ampm/core";
import { EmptyState, FilterChip, LoadMore, QueryErrorState, Stack, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";

import { linkName } from "./guest-links.format";
import { LinksTable } from "./links-table";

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

type Links = ReturnType<typeof useGuestLinks>;

/** The links of one state, a line each, and the way to more. */
function LinkLines({ projectId, links }: { readonly projectId: string; readonly links: Links }) {
  const lines = links.items.map((link) => ({
    key: link.id,
    title: linkName(link),
    link,
    testID: `link-${link.id}`,
  }));
  return (
    <Stack gap={4.5}>
      <LinksTable
        projectId={projectId}
        heading="Household"
        lines={lines}
        testID="household-links"
      />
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

interface ListProps {
  readonly projectId: string;
  readonly state: GuestLinkState;
}

function LinkList({ projectId, state }: ListProps) {
  const goToSignIn = useGoToSignIn();
  const links = useGuestLinks(projectId, { kind: "household", state });
  if (links.isPending) return <TableLoading testID="home-links-loading" />;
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
  return <LinkLines projectId={projectId} links={links} />;
}

/**
 * The households' own links (TW-54, ALinks), those that open first: how often each was opened, and until when it works.
 *
 *   <HouseholdLinks projectId={projectId} />
 */
export function HouseholdLinks({ projectId }: { readonly projectId: string }) {
  const [state, setState] = useState<GuestLinkState>("open");
  const isPhone = !useLayoutAt("md");
  return (
    <Stack gap={4}>
      <ListTools isRolling={isPhone}>
        {STATES.map(({ value, label }) => (
          <FilterChip
            key={value}
            label={label}
            selected={value === state}
            onPress={() => setState(value)}
            testID={`home-links-${value}`}
          />
        ))}
      </ListTools>
      <LinkList key={state} projectId={projectId} state={state} />
    </Stack>
  );
}
