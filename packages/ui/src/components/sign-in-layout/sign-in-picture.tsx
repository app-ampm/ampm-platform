import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import type { PhotoFadeName } from "../../lib/photo-fades";
import type { PhotoName } from "../../lib/photos";
// The part itself, not its folder: this page is in the first file of the portal, the other photo parts are not.
import { Photo } from "../photo/photo";
import { Text } from "../text";
import { Wordmark } from "../wordmark";
import { signInPictureStyles, signInWordsStyles } from "./sign-in-layout.styles";
import type { SignInLayoutMode } from "./use-sign-in-layout-mode";

/** Whose page it is: it picks the photograph. */
export type SignInAudience = "client" | "team";

/** What AMPM is, on the photograph of the page everybody comes in by. */
export interface SignInWelcome {
  readonly title: string;
  readonly text: string;
}

export interface SignInPictureProps {
  readonly mode: SignInLayoutMode;
  readonly audience: SignInAudience;
  readonly welcome: SignInWelcome | undefined;
  readonly testID?: string | undefined;
}

/** Both courtyards are held on their tree and lanterns, which a tall frame would crop. */
const SEAT = { left: 30, top: 50 } as const;

/** The welcome and the team's pages open on a lantern-lit courtyard; a client's invitation on the arches by the lake. */
function photoOf({ mode, audience, welcome }: SignInPictureProps): PhotoName {
  if (welcome) return mode === "phone" ? "pavilion2" : "pavilion";
  return audience === "team" ? "pavilion2" : "arches";
}

function fadeOf({ mode, welcome }: SignInPictureProps): PhotoFadeName {
  if (mode === "split") return welcome ? "welcome" : "brand";
  return welcome && mode === "phone" ? "ground" : "strip";
}

/** The photograph a sign-in page opens on. It is for sight only. */
export function SignInPicture(props: SignInPictureProps) {
  const { mode, welcome, testID } = props;
  const name = photoOf(props);
  return (
    <View
      className={signInPictureStyles({ mode, isWelcome: welcome !== undefined })}
      testID={testID}
    >
      <Photo
        name={name}
        frame={name === "arches" ? undefined : SEAT}
        fade={fadeOf(props)}
        className="absolute inset-0"
      />
    </View>
  );
}

/** From the window's top edge down to the wordmark, below the status bar: 40 to 44 at a desk. */
const BRAND_TOP = { phone: "5", band: "8", split: "10" } as const;
const BRAND_SIZE = { phone: "text-2xl", band: "text-3xl", split: "text-4xl" } as const;

/** What stands on the photograph: the wordmark and, on the welcome at a desk, what AMPM is. */
export function SignInWords({ mode, welcome, testID }: SignInPictureProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={signInWordsStyles({ mode, isWelcome: welcome !== undefined })}
      // Below the status bar, whose height is the device's own measure.
      style={{ paddingTop: insets.top + spacingPx[BRAND_TOP[mode]] }}
      testID={testID}
    >
      <Wordmark className={welcome && mode === "phone" ? "text-3xl" : BRAND_SIZE[mode]} />
      {welcome && mode === "split" ? (
        <View className="max-w-xl gap-4.5">
          {/* The page's one title is the form's: these are the largest words, and no heading. */}
          <Text variant="hero" accessibilityRole="text" className="text-6.5xl">
            {welcome.title}
          </Text>
          <Text className="max-w-md text-lg">{welcome.text}</Text>
        </View>
      ) : null}
    </View>
  );
}
