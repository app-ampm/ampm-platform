import { clientAmount, type ServiceAgreementStaffView } from "@ampm/core";
import { MoneyText, Sheet, Stack, StatusChip, Text } from "@ampm/ui";

import { AgreementActions } from "../consultancy-admin/agreement-actions";
import { feeStructureLabel } from "../consultancy-admin/consultancy-admin.form";
import { staffAgreementBadge } from "../consultancy-admin/consultancy-admin.format";

export interface AccountAgreementSheetProps {
  /** The agreement to work, as the list last read it; null when the sheet is closed. */
  readonly agreement: ServiceAgreementStaffView | null;
  readonly onClose: () => void;
}

/**
 * An agreement with no hotel enquiry, worked from the client's account (TW-15, D-240): its scope, the fee
 * the client agreed to pay (a client amount) and the same actions an enquiry's agreement card offers:
 * send, mark signed offline, activate, complete, cancel.
 */
export function AccountAgreementSheet({ agreement, onClose }: AccountAgreementSheetProps) {
  return (
    <Sheet
      open={agreement !== null}
      onClose={onClose}
      title={agreement?.serviceName ?? ""}
      testID="account-agreement-sheet"
    >
      {agreement ? (
        <Stack gap={4}>
          <StatusChip
            label={staffAgreementBadge[agreement.status].label}
            tone={staffAgreementBadge[agreement.status].tone}
            size="sm"
          />
          <Text>{agreement.scopeText}</Text>
          <Stack gap={1}>
            <Text variant="label" tone="muted">
              {`Fee, ${feeStructureLabel(agreement.feeStructure).toLowerCase()}`}
            </Text>
            <MoneyText
              amount={clientAmount(agreement.fee.minor, agreement.fee.currency)}
              variant="heading"
            />
          </Stack>
          <AgreementActions agreement={agreement} enquiryId={null} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
