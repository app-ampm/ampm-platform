import { useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

import { OpeningAnimation } from "./opening-animation";
import { openingForThisStart } from "./opening-start";

/**
 * The opening animation over the app's first screen, which loads underneath while it plays. It starts on
 * the same picture as the splash screen, so mount it before hiding that. With Reduce Motion on there is
 * none: the splash screen gives way to the app.
 *
 *   <AppStack />
 *   <Opening />
 */
export function Opening() {
  const reduceMotion = useReducedMotion();
  const [line] = useState(() => openingForThisStart(reduceMotion));
  const [done, setDone] = useState(false);
  if (!line || done) return null;
  return <OpeningAnimation line={line} onDone={() => setDone(true)} />;
}
