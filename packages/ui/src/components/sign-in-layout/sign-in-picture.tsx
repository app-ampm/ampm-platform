import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import { Photo } from "../photo";
import type { PhotoName } from "../../lib/photos";
import { Text } from "../text";
import { signInBrandStyles, signInPictureStyles } from "./sign-in-layout.styles";
import type { SignInLayoutMode } from "./use-sign-in-layout-mode";

/** Whose page it is: it picks the photograph and the title's size. */
export type SignInAudience = "client" | "team";

interface PictureProps {
  readonly mode: SignInLayoutMode;
  readonly audience: SignInAudience;
  readonly testID?: string | undefined;
}

/** Both photographs are held on their tree and lanterns, which a tall frame would crop. */
const SEAT = { left: 30, top: 50 } as const;

/** A client's form at a desk stands beside the pavilion; every other sign-in opens on the lantern-lit courtyard. */
const photoOf = ({ mode, audience }: PictureProps): PhotoName =>
  audience === "client" && mode !== "phone" ? "pavilion" : "pavilion2";

/**
 * The photograph a sign-in page opens on, with the wordmark on its dark top. On a phone it runs out into the page, and the
 * title stands on its foot. It is for sight only; the wordmark over it is read.
 */
export function SignInPicture({ mode, audience, testID }: PictureProps) {
  const insets = useSafeAreaInsets();
  const isPhone = mode === "phone";
  return (
    <View className={signInPictureStyles({ mode })} testID={testID}>
      <Photo
        name={photoOf({ mode, audience })}
        frame={SEAT}
        fade={isPhone ? "foot" : "brand"}
        className="absolute inset-0"
      />
      <View
        className={signInBrandStyles}
        // Below the status bar, whose height is the device's own measure.
        style={{ paddingTop: insets.top + spacingPx[isPhone ? "3" : "8"] }}
      >
        <Text variant="wordmark" className={isPhone ? "" : "text-3xl"}>
          {isPhone && audience === "team" ? "AMPM team" : "AMPM"}
        </Text>
      </View>
    </View>
  );
}
