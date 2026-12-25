import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import {
  useMe,
  useReconciliationItems,
  useRunReconciliation,
  useStaffAccess,
} from "@ampm/api-client";
import { isAppError, type ReconciliationItemStatus, type ReconciliationItemView } from "@ampm/core";
import {
  Button,
  EmptyState,
  FilterChip,
  InternalPanel,
  LoadMore,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Select,
  Skeleton,
  Stack,
  useToast,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

import { RowsLoading } from "../admin/rows-loading";
import { ReconciliationItemRow } from "./reconciliation-item-row";
import { ReconciliationSheet } from "./reconciliation-sheet";
import { ReconciliationSummary } from "./reconciliation-summary";
import { KIND_OPTIONS, runToast, STATUS_OPTIONS, type KindFilter } from "./reconciliation.format";

const READ_PERMISSION = "crm.payments.read";
const RESOLVE_PERMISSION = "crm.payments_inbound.update";

const EMPTY_COPY: Record<ReconciliationItemStatus, { title: string; description: string }> = {
  open: {
    title: "Everything matches",
    description: "Every payment that reached the bank is in AMPM.",
  },
  resolved: { title: "Nothing sorted yet", description: "What you mark as sorted shows here." },
  cleared: {
    title: "Nothing has cleared yet",
    description: "A payment that reaches the bank late shows here once it does.",
  },
};

interface Filters {
  readonly status: ReconciliationItemStatus;
  readonly kind: KindFilter;
}

function ItemsFilters({ value, onChange }: { value: Filters; onChange: (next: Filters) => void }) {
  return (
    <Row gap={3} align="end" justify="between" wrap>
      <Row gap={2} wrap testID="recon-status">
        {STATUS_OPTIONS.map(({ value: status, label }) => (
          <FilterChip
            key={status}
            label={label}
            selected={value.status === status}
            onPress={() => onChange({ ...value, status })}
            testID={`recon-status-${status}`}
          />
        ))}
      </Row>
      <Select
        label="What’s wrong"
        value={value.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => onChange({ ...value, kind })}
        className="w-full md:w-56"
        testID="recon-kind"
      />
    </Row>
  );
}

function ItemsList({
  filters,
  onOpen,
}: {
  filters: Filters;
  onOpen: (item: ReconciliationItemView) => void;
}) {
  const goToSignIn = useGoToSignIn();
  const kind = filters.kind === "all" ? undefined : filters.kind;
  const items = useReconciliationItems({ status: filters.status, kind });
  if (items.isPending) return <Skeleton className="h-40 w-full" testID="recon-items-loading" />;
  if (items.isError) {
    return (
      <QueryErrorState
        error={items.error}
        onRetry={items.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to check the payments" }}
      />
    );
  }
  if (items.items.length === 0) {
    return <EmptyState {...EMPTY_COPY[filters.status]} testID="recon-empty" />;
  }
  return (
    <Stack gap={2}>
      {items.items.map((item) => (
        <ReconciliationItemRow key={item.id} item={item} onOpen={onOpen} />
      ))}
      <LoadMore
        hasMore={items.hasMore}
        loading={items.isLoadingMore}
        failed={items.loadMoreError}
        onLoadMore={items.loadMore}
        testID="recon-load-more"
      />
    </Stack>
  );
}

function RunNow() {
  const toast = useToast();
  const run = useRunReconciliation();
  return (
    <Button
      icon="refresh"
      loading={run.isPending}
      onPress={() =>
        run.mutate(undefined, {
          onSuccess: (result) => toast.show({ title: runToast(result), tone: "success" }),
          onError: (error) =>
            toast.show({
              title: isAppError(error) ? error.message : "We couldn’t check the payments",
              tone: "danger",
            }),
        })
      }
      testID="recon-run"
    >
      Check now
    </Button>
  );
}

function ReconciliationBody({ canResolve }: { readonly canResolve: boolean }) {
  const [filters, setFilters] = useState<Filters>({ status: "open", kind: "all" });
  const [opened, setOpened] = useState<ReconciliationItemView | null>(null);
  return (
    <Stack gap={5}>
      <ReconciliationSummary />
      <Stack gap={4}>
        <ItemsFilters value={filters} onChange={setFilters} />
        <InternalPanel testID="recon-items">
          <ItemsList filters={filters} onOpen={setOpened} />
        </InternalPanel>
      </Stack>
      <ReconciliationSheet item={opened} canResolve={canResolve} onClose={() => setOpened(null)} />
    </Stack>
  );
}

/** Who is asking: loading, signed out, not Finance, or the page itself. */
function Gate({
  canRead,
  canResolve,
}: {
  readonly canRead: boolean;
  readonly canResolve: boolean;
}) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) return <RowsLoading testID="recon-me-loading" />;
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to check the payments" }}
      />
    );
  }
  if (!canRead) {
    return (
      <EmptyState
        title="Not for your role"
        description="Checking payments is for Finance and the Super Admin."
        testID="recon-forbidden"
      />
    );
  }
  return <ReconciliationBody canResolve={canResolve} />;
}

export interface ReconciliationScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Check against the bank (TW-80, W7 slice 7e-1, D-239): what the payment company sent to the bank beside
 * AMPM's payments. A daily job reads its report; this page shows what does not agree (money AMPM has no
 * payment for, an amount that differs, a payment that never arrived), and Finance marks each as sorted
 * with a note. Finance and the Super Admin only; the server refuses anyone else.
 *
 *   <ReconciliationScreen tabBar={<AppTabBar />} />
 */
export function ReconciliationScreen({ tabBar }: ReconciliationScreenProps) {
  const router = useRouter();
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  const access = useStaffAccess();
  const canRead = access.holds(READ_PERMISSION);
  const canResolve = access.holds(RESOLVE_PERMISSION);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Check against the bank"
          subtitle="What the payment company sent to the bank, beside what AMPM has"
          onBack={isListed ? undefined : () => router.navigate("/finance")}
          backLabel="Payments"
          actions={canRead && canResolve ? <RunNow /> : null}
          testID="recon-header"
        />
      }
    >
      <Gate canRead={canRead} canResolve={canResolve} />
    </Screen>
  );
}
