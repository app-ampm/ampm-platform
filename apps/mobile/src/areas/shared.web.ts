import type * as trialScreens from "./shared/trials";
import { splitArea } from "./split-area";
import type { ScreensOf } from "./split-side";

const account = splitArea(() => import("./shared/account"));
/** Nothing in a production build, whose routes to them say "not found" (D-247). */
const trials = splitArea<ScreensOf<typeof trialScreens>>(async () =>
  __DEV__ ? import("./shared/trials") : {},
);
const waysIn = splitArea(() => import("./shared/ways-in"));

export const preloadAccount = account.preload;

export const AccountScreen = account.screen("AccountScreen");
export const NotificationPreferencesScreen = account.screen("NotificationPreferencesScreen");
export const NotificationsScreen = account.screen("NotificationsScreen");

export const Gallery = trials.screen("Gallery");

export const ActivateScreen = waysIn.screen("ActivateScreen");
export const AmpmActivateScreen = waysIn.screen("AmpmActivateScreen");
export const DemoArrivalScreen = waysIn.screen("DemoArrivalScreen");
export const DevSignInScreen = waysIn.screen("DevSignInScreen");
export const ForgotPasswordScreen = waysIn.screen("ForgotPasswordScreen");
export const ResetPasswordScreen = waysIn.screen("ResetPasswordScreen");
