import { cn, fieldErrorStyles, fieldHelpStyles } from "@ampm/ui/styles";

import { SiteIcon } from "./site-icon";

export interface FieldMessageOptions {
  /** Shown under the field behind an icon instead of the help; marks the control invalid. */
  readonly error?: string | undefined;
  /** A quiet line under the field while there is no error. */
  readonly help?: string | undefined;
}

/**
 * The ARIA a field's control carries so screen readers announce the problem on the right field (E5):
 * invalid while it has an error, described by the error or else its help, required when it must be
 * filled. Spread it on the control right after its id.
 *
 *   <input id="email" {...fieldAria("email", { error, help })} />
 */
export function fieldAria(
  id: string,
  { error, help, required }: FieldMessageOptions & { readonly required?: boolean | undefined },
) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : help ? `${id}-help` : undefined,
    "aria-required": required ? true : undefined,
  };
}

/**
 * The line under a field, named after its control's id: the error behind its icon in the alert colour, announced (the
 * input keeps what was typed), or the muted help.
 */
export function FieldMessage({ id, error, help }: { readonly id: string } & FieldMessageOptions) {
  if (error)
    return (
      <p
        id={`${id}-error`}
        role="alert"
        className={cn(fieldErrorStyles, "flex flex-row items-start gap-1.5")}
      >
        <SiteIcon name="alert-triangle" className="mt-0.5 size-4" />
        <span className="min-w-0">{error}</span>
      </p>
    );
  if (!help) return null;
  return (
    <p id={`${id}-help`} className={fieldHelpStyles}>
      {help}
    </p>
  );
}
