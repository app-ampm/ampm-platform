import { Input, Row, Select, useLayoutAt } from "@ampm/ui";

import {
  OWNER_OPTIONS,
  TYPE_OPTIONS,
  VISIBILITY_OPTIONS,
  type OwnerFilter,
  type TypeFilter,
  type VisibilityFilter,
} from "./documents-admin.format";

export interface DocumentFilterValues {
  readonly search: string;
  readonly owner: OwnerFilter;
  readonly type: TypeFilter;
  readonly visibility: VisibilityFilter;
}

export const NO_DOCUMENT_FILTERS: DocumentFilterValues = {
  search: "",
  owner: "all",
  type: "all",
  visibility: "all",
};

export interface DocumentsAdminFiltersProps {
  readonly value: DocumentFilterValues;
  readonly onChange: (next: DocumentFilterValues) => void;
}

function SelectFilters({
  value,
  onChange,
  className,
}: DocumentsAdminFiltersProps & { readonly className: string }) {
  return (
    <>
      <Select
        label="Belongs to"
        value={value.owner}
        options={OWNER_OPTIONS}
        onChange={(owner) => onChange({ ...value, owner })}
        className={className}
        testID="documents-owner"
      />
      <Select
        label="Type"
        value={value.type}
        options={TYPE_OPTIONS}
        onChange={(type) => onChange({ ...value, type })}
        className={className}
        testID="documents-type"
      />
      <Select
        label="Visibility"
        value={value.visibility}
        options={VISIBILITY_OPTIONS}
        onChange={(visibility) => onChange({ ...value, visibility })}
        className={className}
        testID="documents-visibility"
      />
    </>
  );
}

/** Search by title, and narrow by the owning record, the file's type and its visibility. */
export function DocumentsAdminFilters({ value, onChange }: DocumentsAdminFiltersProps) {
  const isTablet = useLayoutAt("md");
  return (
    <Row gap={2} wrap align="end" testID="documents-filters">
      <Input
        label="Search titles"
        leadingIcon="search"
        placeholder="File title"
        value={value.search}
        onChangeText={(search) => onChange({ ...value, search })}
        returnKeyType="search"
        className={isTablet ? "md:w-64 md:flex-none" : "min-w-0 basis-full"}
        testID="documents-search"
      />
      <SelectFilters
        value={value}
        onChange={onChange}
        className={isTablet ? "md:w-48 md:flex-none" : "min-w-0 basis-full"}
      />
    </Row>
  );
}
