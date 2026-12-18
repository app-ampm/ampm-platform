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
  Card,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { ReconciliationItemRow } from "./reconciliation-item-row";
import { ReconciliationSheet } from "./reconciliation-sheet";
import { ReconciliationSummary } from "./reconciliation-summary";
import {
  isReconciliationStatus,
  KIND_OPTIONS,
  runToast,
  STATUS_OPTIONS,
  type KindFilter,
} from "./reconciliation.format";

const READ_PERMISSION = "crm.payments.read";
const RESOLVE_PERMISSION = "crm.payments_inbound.update";

const EMPTY_COPY: Record<ReconciliationItemStatus, { title: string; description: string }> = {
  open: {
    title: "Nothing to reconcile",
    description: "Every settlement the gateway reported matches a payment in AMPM.",
  },
  resolved: { title: "Nothing resolved yet", description: "Findings you resolve appear here." },
  cleared: {
    title: "Nothing cleared yet",
    description: "Payments the gateway settled late appear here once it does.",
  },
};

interface Filters {
  readonly status: ReconciliationItemStatus;
  readonly kind: KindFilter;
}

function ItemsFilters({ value, onChange }: { value: Filters; onChange: (next: Filters) => void }) {
  return (
    <Row gap={3} align="end" justify="between" wrap>
      <SegmentedControl
        variant="underline"
        accessibilityLabel="Findings to show"
        options={STATUS_OPTIONS}
        value={value.status}
        onChange={(next) => {
          if (isReconciliationStatus(next)) onChange({ ...value, status: next });
        }}
        testID="recon-status"
      />
      <Select
        label="Kind"
        value={value.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => onChange({ ...value, kind })}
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
        signIn={{ title: "Sign in to view reconciliation" }}
      />
    );
  }
  if (items.items.length === 0) {
    return <EmptyState icon="receipt" {...EMPTY_COPY[filters.status]} testID="recon-empty" />;
  }
  return (
    <Stack gap={1}>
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
      size="sm"
      icon="refresh"
      loading={run.isPending}
      onPress={() =>
        run.mutate(undefined, {
          onSuccess: (result) => toast.show({ title: runToast(result), tone: "success" }),
          onError: (error) =>
            toast.show({
              title: isAppError(error) ? error.message : "Could not run reconciliation",
              tone: "danger",
            }),
        })
      }
      testID="recon-run"
    >
      Run now
    </Button>
  );
}

function ReconciliationBody({ canResolve }: { readonly canResolve: boolean }) {
  const [filters, setFilters] = useState<Filters>({ status: "open", kind: "all" });
  const [opened, setOpened] = useState<ReconciliationItemView | null>(null);
  return (
    <Stack gap={3.5}>
      <ReconciliationSummary />
      <Card padding="sm" testID="recon-items">
        <Stack gap={3}>
          <ItemsFilters value={filters} onChange={setFilters} />
          <ItemsList filters={filters} onOpen={setOpened} />
        </Stack>
      </Card>
      <ReconciliationSheet item={opened} canResolve={canResolve} onClose={() => setOpened(null)} />
    </Stack>
  );
}

/** Who is asking: loading, signed out, not Finance, or the reconciliation itself. */
function Gate({
  canRead,
  canResolve,
}: {
  readonly canRead: boolean;
  readonly canResolve: boolean;
}) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  if (me.isPending) return <Skeleton className="h-64 w-full" testID="recon-me-loading" />;
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view reconciliation" }}
      />
    );
  }
  if (!canRead) {
    return (
      <Text variant="body" tone="muted" testID="recon-forbidden">
        Reconciliation is for Finance and the Super Admin.
      </Text>
    );
  }
  return <ReconciliationBody canResolve={canResolve} />;
}

export interface ReconciliationScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * TW-80 reconciliation (W7 slice 7e-1, D-239): the payment gateway's settlements against AMPM's
 * payments. A daily job reads the settlement report; this screen shows what it found (a settlement AMPM
 * has no payment for, one that differs, a payment not settled in time), and Finance resolves each with a
 * note. Finance and the Super Admin only; the server refuses anyone else.
 *
 *   <ReconciliationScreen tabBar={<AppTabBar />} />
 */
export function ReconciliationScreen({ tabBar }: ReconciliationScreenProps) {
  const router = useRouter();
  const access = useStaffAccess();
  const canRead = access.holds(READ_PERMISSION);
  const canResolve = access.holds(RESOLVE_PERMISSION);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow="Finance & Reports"
          title="Reconciliation"
          onBack={() => router.navigate("/finance")}
          backLabel="Back to Finance"
          actions={canRead && canResolve ? <RunNow /> : null}
          testID="recon-header"
        />
      }
    >
      <Gate canRead={canRead} canResolve={canResolve} />
    </Screen>
  );
}
