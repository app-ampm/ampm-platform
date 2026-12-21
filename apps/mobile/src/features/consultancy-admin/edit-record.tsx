import { useState, type ReactNode } from "react";

import { Button, Sheet, Stack } from "@ampm/ui";

import { FormActions, type FormActionsProps } from "./consultancy-admin.form-widgets";

export interface EditRecordProps {
  /** The record, as a screen reader hears it after "Edit": "the visit on 20 Nov 2026". */
  readonly of: string;
  /** The sheet's title: "Edit the visit". */
  readonly title: string;
  readonly testID: string;
  /** Its form, made afresh each time the sheet opens; `done` closes it. */
  readonly children: (done: () => void) => ReactNode;
}

/**
 * "Edit" on one of an enquiry's records, and the sheet with its form (D-274): what was typed wrong is
 * put right where it stands, not cancelled and added again. For a record still open; the server keeps
 * a finished one as it is.
 *
 *   <EditRecord of="the visit on 20 Nov 2026" title="Edit the visit" testID="visit-edit">
 *     {(done) => <VisitEditForm visit={visit} enquiryId={enquiryId} onDone={done} />}
 *   </EditRecord>
 */
export function EditRecord({ of, title, testID, children }: EditRecordProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = (): void => setIsOpen(false);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        icon="edit"
        accessibilityLabel={`Edit ${of}`}
        onPress={() => setIsOpen(true)}
        testID={testID}
      >
        Edit
      </Button>
      <Sheet open={isOpen} onClose={close} title={title} testID={`${testID}-sheet`}>
        {isOpen ? children(close) : null}
      </Sheet>
    </>
  );
}

/** The fields of an edit over its Cancel and Save. */
export function EditForm({
  children,
  ...actions
}: Omit<FormActionsProps, "submitLabel"> & { readonly children: ReactNode }) {
  return (
    <Stack gap={4}>
      {children}
      <FormActions {...actions} submitLabel="Save" />
    </Stack>
  );
}
