import { Input, Select, type SelectOption } from "@ampm/ui";

import type { FieldFocus } from "@/features/hotels-admin/use-field-focus";

import { SOMEONE_ELSE, SUPPLIER_LABELS as LABELS, type SupplierDraft } from "./supplier-draft";

const NAME_MAX = 255;

export interface VendorSideProps {
  readonly draft: SupplierDraft;
  readonly patch: (next: Partial<SupplierDraft>) => void;
  readonly errors: {
    readonly optionId?: string | undefined;
    readonly vendorName?: string | undefined;
  };
  /** The wedding's vendors and "Someone else"; none when there is nobody to choose. */
  readonly vendors: readonly SelectOption<string>[];
  /** They are still being read: the list is there and fills in, and the cursor stays in it. */
  readonly isReading: boolean;
  readonly disabled: boolean;
  readonly nameRef: ReturnType<FieldFocus<string>["fieldRef"]>;
  readonly testID: string;
}

/** Somebody on no list of the wedding's, by name. */
function NameField({ draft, patch, errors, vendors, disabled, nameRef, testID }: VendorSideProps) {
  return (
    <Input
      label={vendors.length > 0 ? LABELS.vendorName : LABELS.optionId}
      required
      placeholder="e.g. Monsoon Frames"
      value={draft.vendorName}
      onChangeText={(vendorName) => patch({ vendorName })}
      errorText={errors.vendorName}
      maxLength={NAME_MAX}
      disabled={disabled}
      ref={nameRef}
      testID={testID}
    />
  );
}

/**
 * Which vendor a contract or an invoice is with: one the family chose, or somebody else, by name.
 *
 *   <VendorSide {...{ draft, patch, errors, vendors, isReading }} disabled={isSettled} nameRef={ref} testID="contract-vendor" />
 */
export function VendorSide(props: VendorSideProps) {
  const { draft, patch, errors, vendors, isReading, disabled, testID } = props;
  const { optionId } = draft;
  const isList = isReading || vendors.length > 0;
  return (
    <>
      {isList ? (
        <Select
          label={LABELS.optionId}
          required
          value={optionId === "" ? null : optionId}
          options={vendors}
          onChange={(next) => patch({ optionId: next })}
          placeholder="Choose one"
          errorText={errors.optionId}
          disabled={disabled}
          testID={`${testID}-of-wedding`}
        />
      ) : null}
      {!isList || optionId === SOMEONE_ELSE ? <NameField {...props} /> : null}
    </>
  );
}
