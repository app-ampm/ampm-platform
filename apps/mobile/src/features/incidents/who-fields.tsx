import type { RefCallback } from "react";

import { Input, type SelectOption } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";
import { SOMEBODY_ELSE } from "@/features/wedding-day/holder-draft";
import { HolderFields } from "@/features/wedding-day/holder-fields";

import { GIVE_LABELS, type WhoDraft } from "./incident-form";

const PHONE_MAX = 32;

type NameField = "ownerName" | "ownerPhone";

export interface WhoFieldsProps {
  readonly draft: WhoDraft;
  readonly onChange: (next: Partial<WhoDraft>) => void;
  /** From `holderOptions`. */
  readonly options: readonly SelectOption<string>[];
  readonly errors: Partial<Readonly<Record<NameField, string | undefined>>>;
  /** The refs a blocked save moves to. */
  readonly fieldRef: (key: NameField) => RefCallback<FieldNode>;
}

/**
 * Who sees to an incident: one of the wedding's people, or a name with a number to call for somebody who isn't AMPM's.
 *
 *   <WhoFields draft={draft} onChange={patch} options={options} errors={errors} fieldRef={fieldRef} />
 */
export function WhoFields({ draft, onChange, options, errors, fieldRef }: WhoFieldsProps) {
  return (
    <>
      <HolderFields
        label={GIVE_LABELS.owner}
        nameLabel={GIVE_LABELS.ownerName}
        draft={draft}
        onChange={onChange}
        options={options}
        errorText={errors.ownerName}
        nameRef={fieldRef("ownerName")}
        testID="incident-who"
      />
      {draft.owner === SOMEBODY_ELSE ? (
        <Input
          label={GIVE_LABELS.ownerPhone}
          placeholder="e.g. +91 98123 45678"
          keyboardType="phone-pad"
          value={draft.ownerPhone}
          onChangeText={(ownerPhone) => onChange({ ownerPhone })}
          errorText={errors.ownerPhone}
          maxLength={PHONE_MAX}
          ref={fieldRef("ownerPhone")}
          testID="incident-who-phone"
        />
      ) : null}
    </>
  );
}
