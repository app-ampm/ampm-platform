import { View } from "react-native";

import { Select } from "@ampm/ui";

import {
  OWNER_OPTIONS,
  TYPE_OPTIONS,
  VISIBILITY_OPTIONS,
  type OwnerFilter,
  type TypeFilter,
  type VisibilityFilter,
} from "./documents-admin.format";

export interface DocumentFilterValues {
  readonly owner: OwnerFilter;
  readonly type: TypeFilter;
  readonly visibility: VisibilityFilter;
}

export const NO_DOCUMENT_FILTERS: DocumentFilterValues = {
  owner: "all",
  type: "all",
  visibility: "all",
};

export interface DocumentsAdminFiltersProps {
  readonly value: DocumentFilterValues;
  readonly onChange: (next: DocumentFilterValues) => void;
}

/**
 * Narrows the files by what they belong to, their kind and who can open them; the search by name stands
 * beside the page's title.
 *
 *   <DocumentsAdminFilters value={values} onChange={setValues} />
 */
export function DocumentsAdminFilters({ value, onChange }: DocumentsAdminFiltersProps) {
  return (
    <View className="gap-3 md:flex-row" testID="documents-filters">
      <Select
        label="Belongs to"
        value={value.owner}
        options={OWNER_OPTIONS}
        onChange={(owner) => onChange({ ...value, owner })}
        className="md:min-w-0 md:flex-1"
        testID="documents-owner"
      />
      <Select
        label="What it is"
        value={value.type}
        options={TYPE_OPTIONS}
        onChange={(type) => onChange({ ...value, type })}
        className="md:min-w-0 md:flex-1"
        testID="documents-type"
      />
      <Select
        label="Who can open it"
        value={value.visibility}
        options={VISIBILITY_OPTIONS}
        onChange={(visibility) => onChange({ ...value, visibility })}
        className="md:min-w-0 md:flex-1"
        testID="documents-visibility"
      />
    </View>
  );
}
