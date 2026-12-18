import { useState } from "react";
import { useRouter } from "expo-router";

import { useStaffServiceAgreements } from "@ampm/api-client";
import { clientAmount, type ServiceAgreementStaffView } from "@ampm/core";
import {
  Button,
  Card,
  ListItem,
  MoneyText,
  Row,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { AgreementCreateForm } from "../consultancy-admin/agreement-create-form";
import { feeStructureLabel } from "../consultancy-admin/consultancy-admin.form";
import { staffAgreementBadge } from "../consultancy-admin/consultancy-admin.format";
import { AccountAgreementSheet } from "./account-agreement-sheet";

/**
 * One agreement: the service and how its fee is charged, the fee (a client amount: what the client
 * agreed to pay) and the status.
 */
function AgreementRow({
  agreement,
  onPress,
}: {
  readonly agreement: ServiceAgreementStaffView;
  readonly onPress: () => void;
}) {
  const badge = staffAgreementBadge[agreement.status];
  const structure = feeStructureLabel(agreement.feeStructure);
  return (
    <ListItem
      title={agreement.serviceName}
      subtitle={agreement.hotelEnquiryId ? `${structure} · hotel enquiry` : structure}
      trailing={
        <Stack gap={1} align="end">
          <MoneyText amount={clientAmount(agreement.fee.minor, agreement.fee.currency)} />
          <StatusChip label={badge.label} tone={badge.tone} size="sm" />
        </Stack>
      }
      showChevron
      onPress={onPress}
      accessibilityLabel={`${agreement.serviceName}, ${badge.label}, ${structure}`}
      testID={`account-agreement-${agreement.id}`}
    />
  );
}

/** The loaded agreements in one card: one for a hotel enquiry opens it, any other opens its sheet. */
function AgreementList({
  items,
  onOpen,
}: {
  readonly items: readonly ServiceAgreementStaffView[];
  readonly onOpen: (agreement: ServiceAgreementStaffView) => void;
}) {
  return (
    <Card padding="sm">
      <Stack gap={2}>
        {items.map((agreement) => (
          <AgreementRow
            key={agreement.id}
            agreement={agreement}
            onPress={() => onOpen(agreement)}
          />
        ))}
      </Stack>
    </Card>
  );
}

export interface AccountAgreementsProps {
  readonly accountId: string;
  /** Whether the reader may see agreements (`crm.service_agreements.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether the reader may draft one here for any service (`crm.service_agreements.create`). */
  readonly canCreate: boolean;
}

function AgreementsHeader({ onNew }: { readonly onNew: (() => void) | undefined }) {
  return (
    <Row gap={2} align="center" justify="between">
      <Text variant="heading">Service agreements</Text>
      {onNew ? (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={onNew}
          testID="account-agreement-new"
        >
          New agreement
        </Button>
      ) : null}
    </Row>
  );
}

function AgreementsBody({
  agreements,
  onOpen,
}: {
  readonly agreements: ReturnType<typeof useStaffServiceAgreements>;
  readonly onOpen: (agreement: ServiceAgreementStaffView) => void;
}) {
  if (agreements.isPending) return <Skeleton className="h-16 w-full" />;
  const items = agreements.data?.items ?? [];
  if (items.length === 0) {
    return (
      <Text variant="bodySmall" tone="muted">
        No agreements yet. Draft one here for any service, or from a hotel enquiry.
      </Text>
    );
  }
  return <AgreementList items={items} onOpen={onOpen} />;
}

/**
 * The client's paid-service agreements (TW-13 Agreements, TW-15). Sales drafts one here for any service
 * (D-240); one for a hotel enquiry opens that enquiry, where it is worked (TW-27 Agreement), and any other
 * opens a sheet with the same actions. Hidden for a role without the grant; a refused load hides it too
 * (SectionError), a failed one retries.
 */
export function AccountAgreements({ accountId, canRead, canCreate }: AccountAgreementsProps) {
  const router = useRouter();
  const agreements = useStaffServiceAgreements({ accountId }, { enabled: canRead });
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!canRead) return null;
  if (agreements.isError) {
    return (
      <SectionError
        title="Service agreements"
        error={agreements.error}
        onRetry={() => void agreements.refetch()}
      />
    );
  }
  const open = (agreement: ServiceAgreementStaffView): void => {
    if (agreement.hotelEnquiryId) router.push(`/enquiries/${agreement.hotelEnquiryId}`);
    else setOpenId(agreement.id);
  };
  // The sheet reads the agreement from the list, so a move it makes shows as soon as the list re-reads.
  const opened = agreements.data?.items.find((agreement) => agreement.id === openId) ?? null;
  return (
    <Stack gap={2} testID="account-agreements">
      <AgreementsHeader onNew={canCreate && !creating ? () => setCreating(true) : undefined} />
      {creating ? (
        <AgreementCreateForm
          enquiryId={null}
          accountId={accountId}
          onDone={() => setCreating(false)}
        />
      ) : null}
      <AgreementsBody agreements={agreements} onOpen={open} />
      <AccountAgreementSheet agreement={opened} onClose={() => setOpenId(null)} />
    </Stack>
  );
}
