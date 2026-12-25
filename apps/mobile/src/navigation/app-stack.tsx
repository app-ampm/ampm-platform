import { Stack, ThemeProvider } from "expo-router";
import { useMemo } from "react";

import { colors } from "@ampm/tokens";
import { useTheme } from "@ampm/ui";

import { AppChrome } from "./app-chrome";
import { AppTabBar } from "./app-tab-bar";
import { navigationTheme } from "./navigation-theme";
import { PagesFrame, routePath } from "./pages-frame";
import { ScreenCrash } from "./screen-crash";
import { TabBarDock } from "./tab-bar-dock";
import { usePageMotion } from "./use-page-motion";

/**
 * Native: the screen container and the navigator's background take the surface colour of the current
 * scheme from the tokens, so a screen that has not drawn yet shows the midnight canvas, never the
 * navigator's light default; on a tablet the chrome (staff rail or client top navigation) sits around
 * the stack. The phone's tab bar lies over the stack (`TabBarDock`), so it stays put while the pages move
 * beneath it, each the way it came (`usePageMotion`); the row of pages of the team's new menu belongs to its
 * page and moves with it (`PagesFrame`). A screen that throws while drawing shows `ScreenCrash` in its place, inside the stack,
 * so the navigator and the chrome survive it (expo-router 58's per-screen boundary, D-160).
 */
export function AppStack() {
  const { resolved } = useTheme();
  const surface = colors.surface[resolved];
  const theme = useMemo(() => navigationTheme(resolved, surface), [resolved, surface]);
  const motionOf = usePageMotion();
  return (
    <ThemeProvider value={theme}>
      <AppChrome>
        <TabBarDock bar={<AppTabBar />}>
          <Stack
            screenOptions={({ route }) => ({
              headerShown: false,
              contentStyle: { backgroundColor: surface },
              ...motionOf(route.key),
            })}
            screenLayout={({ route, children }) => (
              <PagesFrame pathname={routePath(route.name)}>{children}</PagesFrame>
            )}
            unstable_screenErrorBoundary={ScreenCrash}
          />
        </TabBarDock>
      </AppChrome>
    </ThemeProvider>
  );
}
