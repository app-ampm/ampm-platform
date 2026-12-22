import { createContext, useContext, useEffect, useId, useRef } from "react";

import type { UnsavedFields } from "../lib/unsaved-fields";

/** The form a field stands on, when that form asks before it is left with changes; a `Sheet` is one. */
export const UnsavedFieldsContext = createContext<UnsavedFields | null>(null);

/**
 * Lets the form around a field know what the field holds, so that a stray press never loses it. Give it
 * the field's value and its change handler, and use the handler it returns. Every field of this library
 * does so by itself; a control of the app's own (a chosen file) can too. A search box holds nothing to
 * lose: `isCounted` is false for it.
 *
 *   const choose = useUnsavedField(file?.name, onChange);
 *   <Button onPress={() => pickFile().then(choose)}>Choose a file</Button>
 */
export function useUnsavedField<Args extends readonly unknown[]>(
  value: unknown,
  onChange: ((...args: Args) => void) | null | undefined,
  isCounted = true,
): (...args: Args) => void {
  const form = useContext(UnsavedFieldsContext);
  const id = useId();
  const held = useRef(value);
  useEffect(() => {
    held.current = value;
  }, [value]);
  useEffect(
    () => (isCounted ? form?.add(id, () => held.current) : undefined),
    [form, id, isCounted],
  );
  return (...args) => {
    form?.beforeChange();
    onChange?.(...args);
  };
}
