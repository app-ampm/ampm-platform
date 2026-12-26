/**
 * Whether this build shows the development trial, the component gallery (D-247). Development and tests only:
 * `__DEV__` is false in a production build, where its address shows the not-found page and nothing links to it.
 *
 * @example
 * return showsTrialScreens() ? <Gallery /> : <NotFoundScreen />;
 */
export function showsTrialScreens(): boolean {
  return __DEV__;
}
