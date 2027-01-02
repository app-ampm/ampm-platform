import "../global.css";

import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { ApiProvider } from "@ampm/api-client";
import { CONTRACT } from "@ampm/core";
import { AppUpdateContext, ThemeProvider, ToastProvider } from "@ampm/ui";

import { FirstPageAhead } from "@/areas/first-page-ahead";
import { DayKeeperHost } from "@/features/day-phone/day-keeper-host";
import { UpdatesQuestionHost } from "@/features/day-phone/updates-question-host";
import { DemoAccountFrame } from "@/features/demo/demo-account-frame";
import { PushHost } from "@/features/notifications/push/push-host";
import { Opening } from "@/features/opening/opening";
import { useAppFonts } from "@/lib/app-fonts";
import { hearAppInFront } from "@/lib/app-in-front";
import { appUpdate } from "@/lib/app-update/app-update";
import { noteTouch } from "@/lib/attended";
import { changes } from "@/lib/changes";
import { env } from "@/lib/env";
import { LegalConsentGate } from "@/features/legal/legal-consent-gate";
import { DAY_PHONE } from "@/lib/day-store/keeper";
import { DEVICE_IDS } from "@/lib/device-id";
import { getAccessToken, restoreLocalSession } from "@/lib/session";
import { useStartPictureGoes } from "@/lib/start-picture";
import { reportUncaughtErrors } from "@/lib/uncaught-errors";
import { AppStack } from "@/navigation/app-stack";
import { DemoBanner } from "@/navigation/demo-banner";
import { OfflineFrame } from "@/navigation/offline-frame";
import { PageInFront } from "@/navigation/page-in-front";

SplashScreen.preventAutoHideAsync();
reportUncaughtErrors();
hearAppInFront();

// A crash outside every screen (providers, chrome, demo banner) replaces this layout with AppCrash;
// a crash inside one screen stays in that screen (AppStack's per-screen boundary, D-160).
export { AppCrash as ErrorBoundary } from "@/navigation/app-crash";

/** The pages, and what stands round them all: each may open a sheet, which goes with the page in front. */
function Pages() {
  return (
    <PageInFront>
      <AppUpdateContext value={appUpdate.start}>
        <LegalConsentGate>
          <DemoAccountFrame>
            <AppStack />
            <PushHost />
            <DayKeeperHost />
          </DemoAccountFrame>
        </LegalConsentGate>
      </AppUpdateContext>
      <UpdatesQuestionHost />
    </PageInFront>
  );
}

export default function RootLayout() {
  const hasFonts = useAppFonts();

  // Restore a kept session (a refresh on the web, a restart on a phone, D-231) before the first screen,
  // so the entry route never sends a signed-in person to sign-in. Client-only, in an effect.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    void restoreLocalSession().finally(() => setRestored(true));
  }, []);

  useEffect(() => {
    if (hasFonts && restored) void SplashScreen.hideAsync();
  }, [hasFonts, restored]);

  useStartPictureGoes(hasFonts && restored);

  if (!hasFonts || !restored) return null;

  return (
    <ApiProvider
      baseUrl={env.EXPO_PUBLIC_API_URL}
      getAccessToken={getAccessToken}
      deviceIds={DEVICE_IDS}
      phone={DAY_PHONE}
      contract={CONTRACT}
      onOutdated={appUpdate.isNeeded}
      onChange={changes.heard}
    >
      {/* White for the phone's clock over the obsidian canvas. */}
      <ThemeProvider initialPreference="dark">
        <StatusBar style="light" />
        <OfflineFrame>
          <ToastProvider changes={changes}>
            <View className="flex-1" onTouchStart={noteTouch}>
              <FirstPageAhead />
              <DemoBanner />
              <Pages />
              {/* Over everything, from the splash screen's picture to the first screen. */}
              <Opening />
            </View>
          </ToastProvider>
        </OfflineFrame>
      </ThemeProvider>
    </ApiProvider>
  );
}
