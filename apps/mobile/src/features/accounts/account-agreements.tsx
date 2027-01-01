import { useState } from "react";
import { View } from "react-native";

import { useStaffServiceAgreements } from "@ampm/api-client";
import { clientAmount, type ServiceAgreementStaffView } from "@ampm/core";
import {
  Button,
  ListItem,
  MoneyText,
  Section,
  SectionError,
  Skeleton,
  Text,
  type PressTarget,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { feeStructureLabel } from "../consultancy-admin/consultancy-admin.form";
import { staffAgreementBadge } from "../consultancy-admin/consultancy-admin.format";

import { AccountAgreementForm } from "./account-agreement-form";
import { AccountAgreementSheet } from "./account-agreement-sheet";
import { StatusMark } from "@/components/status-mark";

const TITLE = "Agreements";

/**
 * One agreement: the service and how its fee is charged, the fee (a client amount: what the client
 * agreed to pay) and where it stands.
 */
function AgreementRow({
  agreement,
  press,
}: {
  readonly agreement: ServiceAgreementStaffView;
  /** The enquiry it was drafted for, or its own sheet. */
  readonly press: PressTarget;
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
            className="text-md"
          />
          <StatusMark {...badge} />
        </View>
      }
      showChevron
      {...press}
      accessibilityLabel={`${agreement.serviceName}, ${badge.label}, ${structure}`}
      testID={`account-agreement-${agreement.id}`}
    />
  );
}

function AgreementsBody({
  agreements,
  hotelOnly,
  pressOf,
}: {
  readonly agreements: ReturnType<typeof useStaffServiceAgreements>;
  readonly hotelOnly: boolean;
  readonly pressOf: (agreement: ServiceAgreementStaffView) => PressTarget;
}) {
  if (agreements.isPending) return <Skeleton className="h-17 w-full rounded-md" />;
  const items = agreements.data?.items ?? [];
  if (items.length === 0) {
    return (
      <Text tone="muted">
        {hotelOnly
          ? "No hotel service agreements yet. Draft one here, or from a hotel enquiry."
          : "None yet. Draft one here for any service, or from a hotel enquiry."}
      </Text>
    );
  }
  return (
    <RowList>
      {items.map((agreement) => (
        <AgreementRow key={agreement.id} agreement={agreement} press={pressOf(agreement)} />
      ))}
    </RowList>
  );
}

/** The agreements on the client's page, and the one whose own sheet is open. */
function useAccountAgreements(accountId: string, canRead: boolean) {
  const link = usePageLink();
  const agreements = useStaffServiceAgreements({ accountId }, { enabled: canRead });
  const [openId, setOpenId] = useState<string | null>(null);
  const pressOf = (agreement: ServiceAgreementStaffView): PressTarget =>
    agreement.hotelEnquiryId
      ? link(`/enquiries/${agreement.hotelEnquiryId}`)
      : { onPress: () => setOpenId(agreement.id) };
  // The sheet reads the agreement from the list, so a move it makes shows as soon as the list re-reads.
  const opened = agreements.data?.items.find((agreement) => agreement.id === openId) ?? null;
  return { agreements, pressOf, opened, close: () => setOpenId(null) };
}

function NewAgreementButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button variant="link" size="sm" onPress={onPress} testID="account-agreement-new">
      New agreement
    </Button>
  );
}

export interface AccountAgreementsProps {
  readonly accountId: string;
  /** Whether the reader may see agreements (`crm.service_agreements.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether the reader may draft one here (`crm.service_agreements.create`). */
  readonly canCreate: boolean;
  /** The reader reaches hotel services' agreements only (the Hotel team), so the list is of those alone. */
  readonly hotelOnly?: boolean;
  /** The page's gold button is another: a payment to record. */
  readonly isPaymentFirst?: boolean;
}

/**
 * The client's paid-service agreements (AClient, TW-15). Sales drafts one here for any service
 * (D-240), the Hotel team for a hotel service. One for a hotel enquiry opens that enquiry, where it is
 * worked, and any other opens a sheet with the same actions. Hidden for a role without the grant; a refused
 * load hides it too (SectionError), a failed one retries.
 *
 *   <AccountAgreements accountId={id} canRead canCreate />
 */
export function AccountAgreements(props: AccountAgreementsProps) {
  const { accountId, canRead, canCreate, hotelOnly = false } = props;
  const { agreements, pressOf, opened, close } = useAccountAgreements(accountId, canRead);
  const [creating, setCreating] = useState(false);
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
  return (
    <>
      <Section
        title={TITLE}
        trailing={
          canCreate && !creating ? (
            <NewAgreementButton onPress={() => setCreating(true)} />
          ) : undefined
        }
        testID="account-agreements"
      >
        <AgreementsBody agreements={agreements} hotelOnly={hotelOnly} pressOf={pressOf} />
      </Section>
      {creating ? (
        <AccountAgreementForm
          accountId={accountId}
          onDone={() => setCreating(false)}
          isQuiet={props.isPaymentFirst}
        />
      ) : null}
      <AccountAgreementSheet agreement={opened} onClose={close} />
    </>
  );
}
