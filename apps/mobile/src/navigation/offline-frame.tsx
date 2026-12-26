import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn, OfflineBanner, type Ground } from "@ampm/ui";

import type { StripWords } from "@/features/day-phone/strip-words";
import { useStripWords } from "@/features/day-phone/use-strip-words";

import { useGroundAt } from "./page-ground";
import { TopStripFrame } from "./top-strip-frame";
import { usePageLink } from "./use-page-link";

/** Where the phone's own list is, with what waits on it. */
const LIST = "/account";

interface OfflineStripProps {
  readonly words: StripWords;
  readonly ground: Ground;
  readonly path: string;
}

/**
 * One line, what is safe in it: a pill in the gutter on a phone, a thin bar across a wider window. Over the team's
 * light pages, whose menu is paper too, a pill at every width with night all round it.
 */
function OfflineStrip({ words, ground, path }: OfflineStripProps) {
  const insets = useSafeAreaInsets();
  const { onPress } = usePageLink()(LIST);
  const more = path === LIST ? null : words.more;
  return (
    // The inset is the device's own measure, so it is a style, not a class (styling.md).
    <View style={{ paddingTop: insets.top }} className="bg-surface" testID="offline-strip">
      {/* The strip is night over every page, the team's light ones too, and the clock stands on it. */}
      <StatusBar style="light" />
      <View
        className={cn(
          "on-paper px-4.5",
          ground === "day" ? "py-2" : "pt-2 md:bg-surface md:px-0 md:pt-0",
        )}
      >
        <OfflineBanner
          title={words.title}
          description=""
          icon={words.icon}
          onRetry={more === null ? undefined : onPress}
          retryLabel={more ?? undefined}
          className="self-stretch md:self-center md:py-2"
        />
      </View>
    </View>
  );
}

/**
 * Wraps the app and its toasts: while AMPM can't be reached, a paper strip above every screen says so, and
 * that what is open is safe. It goes by itself once AMPM answers, and the pages on screen read again. On a phone that
 * keeps its owner's weddings it says since when, how many updates wait, and later what wasn't taken (AC-33.6).
 *
 *   <OfflineFrame><ToastProvider>…</ToastProvider></OfflineFrame>
 */
export function OfflineFrame({ children }: { readonly children: ReactNode }) {
  const words = useStripWords();
  const path = usePathname();
  const groundAt = useGroundAt();
  const strip = words && <OfflineStrip words={words} ground={groundAt(path)} path={path} />;
  return <TopStripFrame strip={strip}>{children}</TopStripFrame>;
}
