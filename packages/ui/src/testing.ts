/**
 * @ampm/ui/testing: the kit's test helpers, for the app's own component tests too (reuse rule 2). They run
 * NativeWind's own code, to see a part as a phone draws it. Tests only: nothing in a screen imports it.
 *
 *   import { drawSurfaces, GOLD } from "@ampm/ui/testing";
 *
 *   drawSurfaces();
 *   await renderWithProviders(<LeadsStageTiles … />);
 */
export { DEEP_PEACOCK, drawSurfaces, GOLD, MIDNIGHT, PEACOCK } from "./test/surfaces";
export { formRound } from "./test/form-round";
