import { useCallback, useContext, useRef, type ComponentRef } from "react";
import type { View } from "react-native";

import { needsHelp, TypedFormContext } from "../../hooks/use-typed-field-in-view";
import { Stack, type StackProps } from "../layout";

export interface FormAreaProps extends Omit<StackProps, "onFocus" | "ref"> {
  /**
   * Where the phone has no room for the whole form it shows from its top, for one with something to read
   * while typing. Otherwise it shows from the box being typed in.
   */
  readonly showsFromTop?: boolean | undefined;
}

/**
 * A `Stack` round a form whose button stands on the page: the boxes, then the button, nothing after it. A
 * phone scrolls to the box being typed in and no further, which leaves the button under the keyboard; while
 * one of these boxes is being typed in, the `Screen` or the `Sheet` round it shows the button too, wherever
 * there is room for both. A page may hold several. A form whose button is in the page's or the pop-up's
 * `footer` needs none, nor does a pop-up that is one form and ends with its button.
 *
 *   <FormArea gap={3}>
 *     <Input label="A note for the team" … />
 *     <Button onPress={save}>Save</Button>
 *   </FormArea>
 */
export function FormArea({ showsFromTop = false, ...stack }: FormAreaProps) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const typedForm = useContext(TypedFormContext);
  const tell = useCallback(() => {
    // One inside another heard of it first.
    if (typedForm && !typedForm.current) typedForm.current = { view, showsFromTop };
  }, [typedForm, showsFromTop]);
  return <Stack {...stack} ref={view} {...(needsHelp() ? { onFocus: tell } : undefined)} />;
}
