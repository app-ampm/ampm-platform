import { AppState } from "react-native";

import { watchAppInFront } from "@ampm/api-client";

/**
 * Has the pages read again as somebody comes back to the app (D-464). What only covers it for a moment (the phone's own
 * controls, a question of the system's) is no leaving.
 *
 *   hearAppInFront(); // app/_layout.tsx, as the app loads
 */
export function hearAppInFront(): void {
  watchAppInFront((tell) => {
    const heard = AppState.addEventListener("change", (state) => {
      if (state === "active" || state === "background") tell(state === "active");
    });
    return () => heard.remove();
  });
}
