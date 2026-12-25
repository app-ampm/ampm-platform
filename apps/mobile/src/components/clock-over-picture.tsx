import { StatusBar } from "expo-status-bar";
import { use } from "react";

import { IsInFrontContext } from "@/navigation/in-front";

/**
 * White for the phone's clock and battery while a page that opens on a picture is in front: the team's light pages have
 * them midnight, which a night picture hides. Beside the picture, in whatever draws it.
 *
 *   <View style={{ paddingTop: insets.top }}><ClockOverPicture />{picture}</View>
 */
export function ClockOverPicture() {
  return use(IsInFrontContext) ? <StatusBar style="light" /> : null;
}
