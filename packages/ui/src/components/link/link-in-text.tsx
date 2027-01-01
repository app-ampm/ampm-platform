import { Link as RouterLink, type Href } from "expo-router";
import { Linking } from "react-native";

import { uiCopy } from "../../copy";
import { Text } from "../text";
import type { LinkInTextProps } from "./link-in-text.types";
import { linkLabelStyles, linkTextVariant } from "./link.styles";

export type { LinkInTextProps } from "./link-in-text.types";

/**
 * A link that is some of a sentence's own words. On a phone a box among words stands on their line, higher than the
 * rest, so here the link is words itself; a browser takes `Link` (link-in-text.web.tsx). `Link` is for one that stands
 * alone.
 *
 *   <Text>By paying you accept the <LinkInText href={TERMS_URL} external>terms</LinkInText>.</Text>
 */
export function LinkInText({
  href,
  children,
  textVariant = linkTextVariant.inline,
  external = false,
  testID,
}: LinkInTextProps) {
  const words = (
    <Text
      accessibilityRole="link"
      variant={textVariant}
      tone="inherit"
      className={linkLabelStyles({ variant: "inline", tone: "primary", textVariant })}
      testID={testID}
      {...(external
        ? {
            accessibilityHint: uiCopy.link.external,
            onPress: () => void Linking.openURL(String(href)),
          }
        : {})}
    >
      {children}
    </Text>
  );
  if (external) return words;
  return (
    <RouterLink href={href as Href} asChild>
      {words}
    </RouterLink>
  );
}
