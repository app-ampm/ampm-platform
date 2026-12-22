import "../global.css";

import { GildaDisplay_400Regular } from "@expo-google-fonts/gilda-display";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { RozhaOne_400Regular } from "@expo-google-fonts/rozha-one";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { ApiProvider } from "@ampm/api-client";
import { fontFaces } from "@ampm/tokens";
import { ThemeProvider, ToastProvider } from "@ampm/ui";

import { DemoAccountFrame } from "@/features/demo/demo-account-frame";
import { PushHost } from "@/features/notifications/push/push-host";
import { Opening } from "@/features/opening/opening";
import { env } from "@/lib/env";
import { LegalConsentGate } from "@/features/legal/legal-consent-gate";
import { DEVICE_IDS } from "@/lib/device-id";
import { getAccessToken, restoreLocalSession } from "@/lib/session";
import { reportUncaughtErrors } from "@/lib/uncaught-errors";
import { AppStack } from "@/navigation/app-stack";
import { DemoBanner } from "@/navigation/demo-banner";
import { OfflineFrame } from "@/navigation/offline-frame";

SplashScreen.preventAutoHideAsync();
reportUncaughtErrors();

// A crash outside every screen (providers, chrome, demo banner) replaces this layout with AppCrash;
// a crash inside one screen stays in that screen (AppStack's per-screen boundary, D-160).
export { AppCrash as ErrorBoundary } from "@/navigation/app-crash";

/** Festival Night's faces as the tokens name them (packages/tokens/src/typography.ts), loaded under exactly those names. */
const FONTS = {
  [fontFaces.display]: RozhaOne_400Regular,
  [fontFaces.quote]: GildaDisplay_400Regular,
  [fontFaces.sans]: Manrope_400Regular,
  [fontFaces.sansMedium]: Manrope_500Medium,
  [fontFaces.sansSemibold]: Manrope_600SemiBold,
  [fontFaces.sansBold]: Manrope_700Bold,
  [fontFaces.sansExtrabold]: Manrope_800ExtraBold,
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const ready = fontsLoaded || fontError !== null;

  // Restore a kept session (a refresh on the web, a restart on a phone, D-231) before the first screen,
  // so the entry route never sends a signed-in person to sign-in. Client-only, in an effect.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    void restoreLocalSession().finally(() => setRestored(true));
  }, []);

  useEffect(() => {
    if (ready && restored) void SplashScreen.hideAsync();
  }, [ready, restored]);

  if (!ready || !restored) return null;

  return (
    <ApiProvider
      baseUrl={env.EXPO_PUBLIC_API_URL}
      getAccessToken={getAccessToken}
      deviceIds={DEVICE_IDS}
    >
      {/* Festival Night is dark only: light status-bar content over the midnight canvas. */}
      <ThemeProvider initialPreference="dark">
        <StatusBar style="light" />
        <OfflineFrame>
          <ToastProvider>
            <View className="flex-1">
              <DemoBanner />
              <LegalConsentGate>
                <DemoAccountFrame>
                  <AppStack />
                  <PushHost />
                </DemoAccountFrame>
              </LegalConsentGate>
              {/* Over everything, from the splash screen's picture to the first screen. */}
              <Opening />
            </View>
          </ToastProvider>
        </OfflineFrame>
      </ThemeProvider>
    </ApiProvider>
  );
}
