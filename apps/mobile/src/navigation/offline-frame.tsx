import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSyncExternalStore, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMissingReads } from "@ampm/api-client";
import { cn, OfflineBanner, ToldErrorsContext, type Ground, type IconName } from "@ampm/ui";

import { useStripWords } from "@/features/day-phone/use-strip-words";
import { appUpdate } from "@/lib/app-update/app-update";

import { useGroundAt } from "./page-ground";
import { TopStripFrame } from "./top-strip-frame";
import { updateWords } from "./update-words";
import { usePageLink } from "./use-page-link";

/** Where the phone's own list is, with what waits on it. */
const LIST = "/account";

interface StripProps {
  readonly title: string;
  readonly icon: IconName;
  /** What can be pressed at its end, if anything. */
  readonly press: { readonly label: string; readonly onPress: () => void } | null;
  readonly ground: Ground;
}

/**
 * One line, what is safe in it: a pill in the gutter on a phone, a thin bar across a wider window. Over the team's
 * light pages, whose menu is paper too, a pill at every width with night all round it.
 */
function Strip({ title, icon, press, ground }: StripProps) {
  const insets = useSafeAreaInsets();
  return (
    // The inset is the device's own measure, so it is a style, not a class (styling.md).
    <View style={{ paddingTop: insets.top }} className="bg-surface" testID="offline-strip">
      {/* The strip is night over every page, the team's light ones too, and the clock stands on it. */}
      <StatusBar style="light" />
      <View
        className={cn(
          "on-night px-4.5",
          ground === "day" ? "py-2" : "pt-2 md:bg-surface md:px-0 md:pt-0",
        )}
      >
        <OfflineBanner
          title={title}
          description=""
          icon={icon}
          onRetry={press?.onPress}
          retryLabel={press?.label}
          className="self-stretch md:self-center md:py-2"
        />
      </View>
    </View>
  );
}

type Words = Omit<StripProps, "ground">;

/** Part of the page is missing, and nothing on the page says so (D-464). */
const missingWords = (readAgain: () => void): Words => ({
  title: "Some of this page didn’t load.",
  icon: "alert-circle",
  press: { label: "Try again", onPress: readAgain },
});

/** What there is to say over every page: that AMPM can't be reached, or else that it is ahead of this app (D-462). */
function useStrip(): Words | null {
  const offline = useStripWords();
  const step = useSyncExternalStore(appUpdate.subscribe, appUpdate.getStep, appUpdate.getStep);
  const { onPress } = usePageLink()(LIST);
  const isOnList = usePathname() === LIST;
  if (offline) {
    const more = isOnList ? null : offline.more;
    return { ...offline, press: more === null ? null : { label: more, onPress } };
  }
  const update = updateWords(step, Platform.OS);
  if (!update) return null;
  const { title, press } = update;
  return {
    title,
    icon: "refresh",
    press: press === null ? null : { label: press, onPress: appUpdate.start },
  };
}

/**
 * Wraps the app and its toasts: while AMPM can't be reached, a paper strip above every screen says so, and
 * that what is open is safe. It goes by itself once AMPM answers, and the pages on screen read again. On a phone that
 * keeps its owner's weddings it says since when, how many updates wait, and later what wasn't taken (AC-33.6). With a
 * signal it says when AMPM is ahead of this app, with the way to the newest one, or that part of the page didn't load
 * where the page itself doesn't.
 *
 *   <OfflineFrame><ToastProvider>…</ToastProvider></OfflineFrame>
 */
export function OfflineFrame({ children }: { readonly children: ReactNode }) {
  const path = usePathname();
  const missing = useMissingReads(path);
  const strip = useStrip() ?? (missing.isMissing ? missingWords(missing.readAgain) : null);
  const ground = useGroundAt()(path);
  return (
    <TopStripFrame strip={strip && <Strip {...strip} ground={ground} />}>
      <ToldErrorsContext value={missing.told}>{children}</ToldErrorsContext>
    </TopStripFrame>
  );
}
