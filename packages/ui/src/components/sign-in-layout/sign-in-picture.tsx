import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Artwork } from "../artwork";
import { Text } from "../text";
import {
  signInBrandStyles,
  signInFillStyles,
  signInFortStyles,
  signInPalaceStyles,
  signInPeacockStyles,
  signInPictureStyles,
} from "./sign-in-layout.styles";
import type { SignInLayoutMode } from "./use-sign-in-layout-mode";

/** Whose page it is: it picks the picture, the title's size and the ground the form stands on. */
export type SignInAudience = "client" | "team";

interface PictureProps {
  readonly mode: SignInLayoutMode;
  readonly audience: SignInAudience;
  readonly testID?: string | undefined;
}

/** What stands behind the wordmark; the peacock comes under it instead (`SignInPicture`). */
function Backdrop({ mode, audience }: PictureProps) {
  if (audience === "client") {
    return mode === "phone" ? null : <Artwork name="lake" className={signInFillStyles} />;
  }
  if (mode === "phone") return <Artwork name="fort" className={signInFortStyles} />;
  return (
    <>
      <Artwork name="sky-wide" className={signInFillStyles} />
      <Artwork name="wide-front" className={signInPalaceStyles} />
    </>
  );
}

/** "AMPM", or "AMPM team" on the team's phones, in the ink the picture behind it needs. */
function Brand({ mode, audience }: PictureProps) {
  const insets = useSafeAreaInsets();
  const isPhone = mode === "phone";
  const isTeamPhone = isPhone && audience === "team";
  const place = isPhone && audience === "client" ? "centred" : "corner";
  return (
    // Over the picture, so placed from the edges: below the status bar, and 24 (32 at a desk) under it.
    <View
      className={signInBrandStyles({ place })}
      style={{ paddingTop: insets.top + (isPhone ? 12 : 32) }}
    >
      <Text
        variant="wordmark"
        tone={isTeamPhone ? "onBrand" : "primary"}
        className={isPhone ? "" : "text-3xl"}
      >
        {isTeamPhone ? "AMPM team" : "AMPM"}
      </Text>
    </View>
  );
}

/**
 * The picture a sign-in page opens on: the peacock on a client's phone and the palace on the lake
 * beside a client's form; the fort on the team's phones and the palace at night beside the team's form.
 * Drawn for sight only; the wordmark over it is read.
 */
export function SignInPicture({ mode, audience, testID }: PictureProps) {
  return (
    <View className={signInPictureStyles({ mode, audience })} testID={testID}>
      <Backdrop mode={mode} audience={audience} />
      <Brand mode={mode} audience={audience} />
      {mode === "phone" && audience === "client" ? (
        <Artwork name="peacock" fit="contain" position="bottom" className={signInPeacockStyles} />
      ) : null}
    </View>
  );
}
