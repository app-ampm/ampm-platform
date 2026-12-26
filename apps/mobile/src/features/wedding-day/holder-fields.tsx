import type { RefCallback } from "react";

import { Input, Select, type SelectOption } from "@ampm/ui";

import type { FieldNode } from "@/features/hotels-admin/use-field-focus";

import { SOMEBODY_ELSE, type HolderDraft } from "./holder-draft";

const NAME_MAX = 120;
const SEARCH_FROM = 8;

export interface HolderFieldsProps {
  /** What they do: "Who sees to it", "Who calls it". */
  readonly label: string;
  readonly nameLabel: string;
  readonly draft: HolderDraft;
  readonly onChange: (next: Partial<HolderDraft>) => void;
  /** From `holderOptions`. */
  readonly options: readonly SelectOption<string>[];
  readonly errorText: string | undefined;
  /** The ref a blocked save moves to. */
  readonly nameRef: RefCallback<FieldNode>;
  /** "<testID>" and "<testID>-name". */
  readonly testID: string;
}

/**
 * Whose something of the day is: picked from the wedding's people, or typed in where it is nobody of AMPM's.
 *
 *   <HolderFields label="Who calls it" nameLabel="Their name" draft={draft} onChange={patch} options={people} … />
 */
export function HolderFields(props: HolderFieldsProps) {
  const { label, nameLabel, draft, onChange, options, errorText, nameRef, testID } = props;
  return (
    <>
      <Select
        label={label}
        value={draft.owner}
        options={options}
        onChange={(owner) => onChange({ owner })}
        searchable={options.length > SEARCH_FROM}
        searchLabel="Find a person"
        testID={testID}
      />
      {draft.owner === SOMEBODY_ELSE ? (
        <Input
          label={nameLabel}
          required
          placeholder="e.g. The hotel’s banquet manager"
          value={draft.ownerName}
          onChangeText={(ownerName) => onChange({ ownerName })}
          errorText={errorText}
          maxLength={NAME_MAX}
          ref={nameRef}
          testID={`${testID}-name`}
        />
      ) : null}
    </>
  );
}
