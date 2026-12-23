import { useState } from "react";

/**
 * What a sheet was opened on, as it stood at that moment. A page reads itself again while a sheet lies over it, and what
 * comes back is another object though nothing in it changed, which would empty a half-typed form seeded from it.
 *
 *   const opened = useAtOpening(isOpen, design);
 *   const { draft } = useSheetDraft(isOpen, opened, draftFromDesign);
 */
export function useAtOpening<T>(isOpen: boolean, value: T): T {
  const [opened, setOpened] = useState({ isOpen, value });
  if (isOpen !== opened.isOpen) setOpened({ isOpen, value: isOpen ? value : opened.value });
  return opened.value;
}
