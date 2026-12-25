import { useRef, type ComponentRef, type ReactNode, type RefObject } from "react";
import { useWindowDimensions, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import { Stack } from "../layout";
import { Screen } from "../screen";
import { Text } from "../text";
import {
  signInColumnStyles,
  signInContentStyles,
  signInFieldsStyles,
  signInFormSideStyles,
  signInFrameStyles,
  signInTitleStyles,
} from "./sign-in-layout.styles";
import { SignInPicture, type SignInAudience } from "./sign-in-picture";
import { useSignInLayoutMode } from "./use-sign-in-layout-mode";

export interface SignInLayoutProps extends Omit<ViewProps, "children"> {
  readonly audience: SignInAudience;
  readonly title: string;
  /** One line under the title: what to type here, or what happens next. */
  readonly subtitle?: string | undefined;
  /** Over the title: the steps of setting up an account (`<Stepper orientation="inline" />`). */
  readonly steps?: ReactNode;
  /** The form. It keeps its state at every width. */
  readonly children: ReactNode;
  /** What follows the form: other ways in, help, each child a block of its own. */
  readonly aside?: ReactNode;
  /** Classes for the screen's root. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

type HeadingProps = Pick<SignInLayoutProps, "title" | "subtitle" | "steps" | "audience">;

/** The steps, the title and the line under it. */
function SignInHeading({ title, subtitle, steps, audience }: HeadingProps) {
  const mode = useSignInLayoutMode();
  return (
    <Stack gap={3.5}>
      {steps}
      <Stack gap={2}>
        <Text
          variant="title"
          accessibilityRole="header"
          aria-level={1}
          className={signInTitleStyles({ mode, audience })}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text tone="muted" className={mode === "phone" ? "text-md" : "text-lg"}>
            {subtitle}
          </Text>
        ) : null}
      </Stack>
    </Stack>
  );
}

interface SignInColumnProps extends HeadingProps, Pick<SignInLayoutProps, "children" | "aside"> {
  /** Round the form, for the page to keep its button above the keyboard. */
  readonly formRef: RefObject<ComponentRef<typeof View> | null>;
  /** A part's test ID, after the page's own. */
  readonly part: (name: string) => string | undefined;
}

/** The heading, the form and what follows it. */
function SignInColumn({ children, aside, formRef, part, ...heading }: SignInColumnProps) {
  const mode = useSignInLayoutMode();
  return (
    <View className={signInColumnStyles({ mode })} testID={part("column")}>
      <SignInHeading {...heading} />
      {children ? (
        <View ref={formRef} className={signInFieldsStyles} testID={part("fields")}>
          {children}
        </View>
      ) : null}
      {aside ? (
        <Stack gap={3} testID={part("aside")}>
          {aside}
        </Stack>
      ) : null}
    </View>
  );
}

/**
 * The page a person signs in on, laid out once for every sign-in, activation and password screen: a
 * picture, then the title, the form and other ways in. On a phone the form is a sheet rising over the
 * picture: paper for a client, night for the team. From 768 the picture runs across the top, and from
 * 1024 it stands beside the form. The tree is the same at every width, so the form keeps what was typed
 * when a tablet turns or a window is resized. Content that changes with the arrangement (a code's cells)
 * reads `useSignInLayoutMode`. While somebody types in the form, a phone shows it down to its button above
 * the keyboard (`Screen`'s `formRef`).
 *
 *   <SignInLayout
 *     audience="client"
 *     title="Welcome back"
 *     subtitle="Type the mobile number AMPM has for you. We'll text you a code."
 *     aside={<Link href="/access-help">Need access? Contact AMPM</Link>}
 *   >
 *     <MobileForm />
 *   </SignInLayout>
 */
export function SignInLayout({
  audience,
  title,
  subtitle,
  steps,
  children,
  aside,
  ...screen
}: SignInLayoutProps) {
  const heading = { title, subtitle, steps };
  const mode = useSignInLayoutMode();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const form = useRef<ComponentRef<typeof View>>(null);
  const part = (name: string) => (screen.testID ? `${screen.testID}-${name}` : undefined);
  return (
    <Screen edges="bleed" contentClassName={signInContentStyles} formRef={form} {...screen}>
      <View
        className={signInFrameStyles({ mode })}
        // Beside each other, both sides fill at least the window: a measured height, so a style.
        style={mode === "split" ? { minHeight: height } : undefined}
        testID={part("frame")}
      >
        <SignInPicture mode={mode} audience={audience} testID={part("picture")} />
        <View
          className={signInFormSideStyles({ mode, audience })}
          style={{ paddingBottom: insets.bottom + spacingPx[mode === "split" ? "12" : "8"] }}
          testID={part("form")}
        >
          <SignInColumn {...heading} audience={audience} aside={aside} formRef={form} part={part}>
            {children}
          </SignInColumn>
        </View>
      </View>
    </Screen>
  );
}
