import { Button } from "@ampm/ui";

import { focusMainPart, MAIN_ADDRESS } from "./main-part";

/**
 * The first thing the Tab key reaches in a browser: past the menu, to the page (WCAG 2.4.1). Nobody sees it until the
 * focus is on it.
 */
export function SkipLink() {
  return (
    <Button
      variant="paper"
      href={MAIN_ADDRESS}
      onPress={focusMainPart}
      className="absolute left-4 top-4 z-toast -translate-y-32 focus:translate-y-0"
      testID="skip-link"
    >
      Skip to the page
    </Button>
  );
}
