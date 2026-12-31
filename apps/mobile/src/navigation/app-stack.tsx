import { Stack, ThemeProvider, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, type ReactNode } from "react";
import { useWindowDimensions } from "react-native";

import { useReadPagesAgain } from "@ampm/api-client";
import { colors } from "@ampm/tokens";
import { isPhoneWindow, PageRefreshContext, useTheme } from "@ampm/ui";

import { AppChrome } from "./app-chrome";
import { AppTabBar } from "./app-tab-bar";
import { isAudienceRoute } from "./chrome-audience";
import { IsInFrontContext } from "./in-front";
import { navigationTheme } from "./navigation-theme";
import { PageSheets } from "./page-sheets";
import { PagesFrame } from "./pages-frame";
import { routePath } from "./route-path";
import { ScreenCrash } from "./screen-crash";
import { TabBarDock } from "./tab-bar-dock";
import { usePageMotion } from "./use-page-motion";

interface StackPageProps {
  readonly routeKey: string;
  readonly path: string;
  readonly children: ReactNode;
}

/**
 * One page of the stack, with the row of its place's pages, told whether it is the one in front. Pulled down, the pages
 * of somebody who is signed in read again (D-464); sign-in has nothing to read.
 */
function StackPage({ routeKey, path, children }: StackPageProps) {
  const readAgain = useReadPagesAgain();
  return (
    <IsInFrontContext value={useIsFocused()}>
      <PageSheets routeKey={routeKey}>
        <PageRefreshContext value={isAudienceRoute(path) ? readAgain : null}>
          <PagesFrame pathname={path}>{children}</PagesFrame>
        </PageRefreshContext>
      </PageSheets>
    </IsInFrontContext>
  );
}

/**
 * Native: the screen container and the navigator's background take the surface colour of the current
 * scheme from the tokens, so a screen that has not drawn yet shows the obsidian canvas, never the
 * navigator's light default; on a tablet the chrome (staff rail or client top navigation) sits around
 * the stack. The phone's tab bar lies over the stack (`TabBarDock`), so it stays put while the pages move
 * beneath it, each the way it came (`usePageMotion`); the row of pages of the team's new menu belongs to its
 * page and moves with it (`PagesFrame`), and so do its sheets (`PageSheets`). A screen that throws while drawing shows `ScreenCrash` in its place, inside the stack,
 * so the navigator and the chrome survive it (expo-router 58's per-screen boundary, D-160).
 *
 * On a phone the pages stand upright however it is held, and a tablet turns them (D-475). That is said here and not in
 * `app.json`, so a film that fills the screen may still turn: the system asks whichever is in front.
 */
export function AppStack() {
  const { resolved } = useTheme();
  const surface = colors.surface[resolved];
  const theme = useMemo(() => navigationTheme(resolved, surface), [resolved, surface]);
  const motionOf = usePageMotion();
  const orientation = isPhoneWindow(useWindowDimensions()) ? "portrait_up" : "default";
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <AppChrome>
        <TabBarDock bar={<AppTabBar />}>
          <Stack
            screenOptions={({ route }) => ({
              headerShown: false,
              orientation,
              contentStyle: { backgroundColor: surface },
              ...motionOf(route.key),
            })}
            screenLayout={({ route, children }) => (
              <StackPage routeKey={route.key} path={routePath(route.name, route.params)}>
                {children}
              </StackPage>
            )}
            unstable_screenErrorBoundary={ScreenCrash}
          />
        </TabBarDock>
      </AppChrome>
    </ThemeProvider>
  );
}
