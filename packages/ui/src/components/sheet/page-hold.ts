import { createContext, type ComponentType } from "react";

export interface PageHoldProps {
  /** Whether the page must ask before it is left. */
  readonly isHeld: boolean;
  /** Called instead of leaving the page, when the person tried to. */
  readonly onBack: () => void;
}

/**
 * What keeps a page in place while a form over it has changes in it, so the browser's Back asks as a
 * press outside the form does. The app gives it, since navigation is its own; without one, only the
 * sheet's own ways to close ask.
 *
 *   <PageHoldContext value={PageHold}>{screen}</PageHoldContext>
 */
export const PageHoldContext = createContext<ComponentType<PageHoldProps> | null>(null);
