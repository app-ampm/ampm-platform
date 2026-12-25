import type { MeResponse } from "@ampm/core";

/** Every bar's own: whichever draws, it is the same one to a test. */
export const TAB_BAR_TEST_ID = "app-tab-bar";

/** Whose bar it is, and where they are. */
export interface PersonTabBarProps {
  readonly me: MeResponse;
  readonly pathname: string;
}
