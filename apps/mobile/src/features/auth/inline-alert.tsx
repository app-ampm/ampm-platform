import { FieldAlert } from "@/features/hotels-admin/field-alert";

/**
 * An error that answers an action, under it: the line a field's own error is, and nothing while there is none.
 *
 *   <InlineAlert text={step.sendError} />
 */
export function InlineAlert({ text }: { readonly text: string | undefined }) {
  return text ? <FieldAlert text={text} /> : null;
}
