import type { ReactNode } from "react";
import { useWindowDimensions, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import { FormArea } from "../form-area";
import { Stack } from "../layout";
import { Screen } from "../screen/screen";
import { Text } from "../text";
import {
  signInColumnStyles,
  signInContentStyles,
  signInFieldsStyles,
  signInFormSideStyles,
  signInFrameStyles,
  signInTitleStyles,
} from "./sign-in-layout.styles";
import {
  SignInPicture,
  SignInWords,
  type SignInAudience,
  type SignInWelcome,
} from "./sign-in-picture";
import { useSignInLayoutMode } from "./use-sign-in-layout-mode";

export interface SignInLayoutProps extends Omit<ViewProps, "children"> {
  readonly audience: SignInAudience;
  readonly title: string;
  /** One line under the title: what to type here, or what happens next. */
  readonly subtitle?: string | undefined;
  /** Over the title: the steps of setting up an account, the way back, whether a client or the team signs in. */
  readonly above?: ReactNode;
  /** The page everybody comes in by: its photograph fills the window at a desk, with these words at its foot. */
  readonly welcome?: SignInWelcome | undefined;
  /** The form. It keeps its state at every width. */
  readonly children: ReactNode;
  /** What follows the form: other ways in, help, each child a block of its own. */
  readonly aside?: ReactNode;
  /** Classes for the screen's root. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

type HeadingProps = Pick<SignInLayoutProps, "title" | "subtitle" | "above" | "welcome">;

/** What stands over the title, the title and the line under it. */
function SignInHeading({ title, subtitle, above, welcome }: HeadingProps) {
  const mode = useSignInLayoutMode();
  return (
    <Stack gap={welcome ? 6 : 3.5} className="mb-1 lg:mb-2">
      {above}
      <Stack gap={2.5}>
        <Text
          variant="title"
          accessibilityRole="header"
          className={signInTitleStyles({ mode, isWelcome: welcome !== undefined })}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className={mode === "phone" ? "text-md" : "text-base"}>{subtitle}</Text>
        ) : null}
      </Stack>
    </Stack>
  );
}

interface SignInColumnProps extends HeadingProps, Pick<SignInLayoutProps, "children" | "aside"> {
  /** A part's test ID, after the page's own. */
  readonly part: (name: string) => string | undefined;
}

/** The heading, the form and what follows it. */
function SignInColumn({ children, aside, part, ...heading }: SignInColumnProps) {
  const mode = useSignInLayoutMode();
  return (
    <View className={signInColumnStyles({ mode })} testID={part("column")}>
      <SignInHeading {...heading} />
      {children ? (
        <FormArea showsFromTop className={signInFieldsStyles} testID={part("fields")}>
          {children}
        </FormArea>
      ) : null}
      {aside ? <Stack testID={part("aside")}>{aside}</Stack> : null}
    </View>
  );
}

/**
 * The page a person signs in on, laid out once for every sign-in, activation and password screen: a
 * picture, then the title, the form and other ways in. On a phone and a tablet the photograph runs out into the
 * page over the form, and from 1024 it stands beside it. With `welcome` it fills the window behind the form. The tree is the same at every width, so the form keeps what was typed
 * when a tablet turns or a window is resized. Content that changes with the arrangement (a code's cells)
 * reads `useSignInLayoutMode`. While somebody types in the form, a phone shows it down to its button above
 * the keyboard (`FormArea`).
 *
 *   <SignInLayout
 *     audience="client"
 *     title="Welcome back"
 *     subtitle="Type the mobile number AMPM has for you. We'll send you a code."
 *     aside={<Link href="/access-help">Need access? Contact AMPM</Link>}
 *   >
 *     <MobileForm />
 *   </SignInLayout>
 */
export function SignInLayout({
  audience,
  title,
  subtitle,
  above,
  welcome,
  children,
  aside,
  ...screen
}: SignInLayoutProps) {
  const heading = { title, subtitle, above, welcome };
  const mode = useSignInLayoutMode();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWelcome = welcome !== undefined;
  const fillsWindow = mode === "split" || (isWelcome && mode === "phone");
  const part = (name: string) => (screen.testID ? `${screen.testID}-${name}` : undefined);
  return (
    <Screen edges="bleed" contentClassName={signInContentStyles} {...screen}>
      <View
        className={signInFrameStyles({ mode })}
        // Beside each other, both sides fill at least the window: a measured height, so a style.
        style={fillsWindow ? { minHeight: height } : undefined}
        testID={part("frame")}
      >
        <SignInPicture {...{ mode, audience, welcome }} testID={part("picture")} />
        <SignInWords {...{ mode, audience, welcome }} testID={part("words")} />
        <View
          className={signInFormSideStyles({ mode, isWelcome })}
          style={{ paddingBottom: insets.bottom + spacingPx[mode === "split" ? "12" : "8"] }}
          testID={part("form")}
        >
          <SignInColumn {...heading} aside={aside} part={part}>
            {children}
          </SignInColumn>
        </View>
      </View>
    </Screen>
  );
}
