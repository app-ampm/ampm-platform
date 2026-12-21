import { useCallback, useRef, type Ref, type RefCallback, type RefObject } from "react";

/**
 * A component's own ref to an element its caller may also hold one to: put `attach` on the element, and
 * read it from `own`.
 *
 *   const { own, attach } = useMergedRef(ref);
 *   <TextInput ref={attach} />; own.current?.focus();
 */
export function useMergedRef<Element>(ref: Ref<Element> | undefined): {
  readonly own: RefObject<Element | null>;
  readonly attach: RefCallback<Element>;
} {
  const own = useRef<Element>(null);
  const attach = useCallback(
    (element: Element | null) => {
      own.current = element;
      if (typeof ref === "function") return ref(element);
      if (ref) ref.current = element;
      return undefined;
    },
    [ref],
  );
  return { own, attach };
}
