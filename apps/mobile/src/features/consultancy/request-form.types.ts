import type { AssistanceRequestForm } from "./use-assistance-request";

export interface RequestFormProps {
  readonly form: AssistanceRequestForm;
}

export interface AddHotelsProps extends RequestFormProps {
  /** Opens the list of hotels, to ask more than one; left out while the list is already open. */
  readonly onAddHotels: (() => void) | undefined;
}
