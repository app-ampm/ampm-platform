import { FormSaveBar } from "@/components/form-save-bar";

export interface HotelProfileSaveBarProps {
  readonly isNew: boolean;
  readonly isChanged: boolean;
  readonly isSaving: boolean;
  readonly onSave: () => void;
}

/** Where the form stands, for a hotel already saved: a new one says what it needs at the top. */
function savedLine({ isNew, isChanged }: HotelProfileSaveBarProps): string | null {
  if (isChanged) return "Not saved yet";
  return isNew ? null : "Nothing changed yet";
}

/**
 * The hotel form's foot: its one gold button, and a line that says whether anything waits to be saved.
 *
 *   <Screen footer={<HotelProfileSaveBar isNew={false} isChanged={form.isChanged} … />}>
 */
export function HotelProfileSaveBar(props: HotelProfileSaveBarProps) {
  return (
    <FormSaveBar
      label={props.isNew ? "Add hotel" : "Save"}
      status={savedLine(props)}
      isSaving={props.isSaving}
      onSave={props.onSave}
      statusTestID="hotel-form-status"
      testID="hotel-profile-submit"
    />
  );
}
