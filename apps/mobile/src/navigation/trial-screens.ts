/**
 * Whether this build shows the development trials: the component gallery and the sprint 2 field notes
 * (D-247). Development and tests only: `__DEV__` is false in a production build, where their addresses
 * show the not-found page and nothing links to them. The Tasks area returns with the real task screens.
 *
 * @example
 * return showsTrialScreens() ? <Gallery /> : <NotFoundScreen />;
 */
export function showsTrialScreens(): boolean {
  return __DEV__;
}
