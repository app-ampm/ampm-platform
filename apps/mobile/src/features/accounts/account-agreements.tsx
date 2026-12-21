import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { useStaffServiceAgreements } from "@ampm/api-client";
import { clientAmount, type ServiceAgreementStaffView } from "@ampm/core";
import { Button, ListItem, MoneyText, SectionError, Skeleton, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { AgreementCreateForm } from "../consultancy-admin/agreement-create-form";
import { feeStructureLabel } from "../consultancy-admin/consultancy-admin.form";
import { staffAgreementBadge } from "../consultancy-admin/consultancy-admin.format";

import { AccountAgreementSheet } from "./account-agreement-sheet";

const TITLE = "Agreements";

/**
 * One agreement: the service and how its fee is charged, the fee (a client amount: what the client
 * agreed to pay) and where it stands.
 */
function AgreementRow({
  agreement,
  isFirst,
  onPress,
}: {
  readonly agreement: ServiceAgreementStaffView;
  readonly isFirst: boolean;
  readonly onPress: () => void;
}) {
  const badge = staffAgreementBadge[agreement.status];
  const structure = feeStructureLabel(agreement.feeStructure);
  return (
    <ListItem
      tone="plain"
      title={agreement.serviceName}
      subtitle={agreement.hotelEnquiryId ? `${structure}, for a hotel enquiry` : structure}
      trailing={
        <View className="items-end gap-1 md:flex-row md:items-center md:gap-4">
          <MoneyText
            amount={clientAmount(agreement.fee.minor, agreement.fee.currency)}
            variant="body"
          />
          <StatusChip label={badge.label} tone={badge.tone} size="sm" />
        </View>
      }
      showChevron
      onPress={onPress}
      accessibilityLabel={`${agreement.serviceName}, ${badge.label}, ${structure}`}
      className={isFirst ? "border-t-0" : undefined}
      testID={`account-agreement-${agreement.id}`}
    />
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
      <Text tone="muted">None yet. Draft one here for any service, or from a hotel enquiry.</Text>
    );
  }
  return (
    <View>
      {items.map((agreement, index) => (
        <AgreementRow
          key={agreement.id}
          agreement={agreement}
          isFirst={index === 0}
          onPress={() => onOpen(agreement)}
        />
      ))}
    </View>
  );
}

export interface AccountAgreementsProps {
  readonly accountId: string;
  /** Whether the reader may see agreements (`crm.service_agreements.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether the reader may draft one here for any service (`crm.service_agreements.create`). */
  readonly canCreate: boolean;
}

/**
 * The client's paid-service agreements (Admin-Account, TW-15). Sales drafts one here for any service
 * (D-240); one for a hotel enquiry opens that enquiry, where it is worked, and any other opens a sheet
 * with the same actions. Hidden for a role without the grant; a refused load hides it too
 * (SectionError), a failed one retries.
 *
 *   <AccountAgreements accountId={id} canRead canCreate />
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
        title={TITLE}
        error={agreements.error}
        onRetry={() => void agreements.refetch()}
      />
    );
  }
  const open = (agreement: ServiceAgreementStaffView): void => {
    if (agreement.hotelEnquiryId) router.push(`/enquiries/${agreement.hotelEnquiryId}`);
    else setOpenId(agreement.id);
  };
  const newButton = (
    <Button
      variant="secondary"
      size="sm"
      icon="plus"
      onPress={() => setCreating(true)}
      testID="account-agreement-new"
    >
      New agreement
    </Button>
  );
  // The sheet reads the agreement from the list, so a move it makes shows as soon as the list re-reads.
  const opened = agreements.data?.items.find((agreement) => agreement.id === openId) ?? null;
  return (
    <>
      <Panel
        title={TITLE}
        trailing={canCreate && !creating ? newButton : undefined}
        testID="account-agreements"
      >
        <AgreementsBody agreements={agreements} onOpen={open} />
      </Panel>
      {creating ? (
        <AgreementCreateForm
          enquiryId={null}
          accountId={accountId}
          onDone={() => setCreating(false)}
        />
      ) : null}
      <AccountAgreementSheet agreement={opened} onClose={() => setOpenId(null)} />
    </>
  );
}
