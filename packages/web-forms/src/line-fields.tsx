import { createContext, useContext, type ReactNode } from "react";

/** How a text field is framed: the kit's box, or only the line under it. */
export type FieldFrame = "field" | "line";

const FrameContext = createContext<FieldFrame>("field");

/**
 * The text fields inside have only a line under them, as on the enquiry's ivory (AsContact), rather than a box.
 *
 *   <LineFields>
 *     <TextField id="name" label="Your name" … />
 *   </LineFields>
 */
export function LineFields({ children }: { readonly children: ReactNode }) {
  return <FrameContext.Provider value="line">{children}</FrameContext.Provider>;
}

/** The frame of the fields around ({@link LineFields}), for `fieldStyles({ look })` and `fieldTextStyles({ look })`. */
export function useFieldFrame(): FieldFrame {
  return useContext(FrameContext);
}
