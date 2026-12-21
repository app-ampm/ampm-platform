import { useEffect, useRef, type RefObject } from "react";

/**
 * After a send that found mistakes, the keyboard goes to the first field that needs fixing, in the
 * order the page shows them. Give the ref to the form, and set a new `errors` object on every try, so a
 * second try with the same mistake goes back to it.
 *
 *   const formRef = useFocusFirstError(errors);
 *   <form ref={formRef} noValidate onSubmit={onSubmit}>…</form>
 */
export function useFocusFirstError(
  errors: Readonly<Record<string, string | undefined>>,
): RefObject<HTMLFormElement | null> {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  return form;
}
