import { Stack, ThemeProvider, useIsFocused, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, type ReactNode } from "react";

import { colors, surfaceScopes } from "@ampm/tokens";
import { useTheme } from "@ampm/ui";

import { AppChrome } from "./app-chrome";
import { AppTabBar } from "./app-tab-bar";
import { IsInFrontContext } from "./in-front";
import { navigationTheme } from "./navigation-theme";
import { useGroundAt } from "./page-ground";
import { PagesFrame } from "./pages-frame";
import { routePath } from "./route-path";
import { ScreenCrash } from "./screen-crash";
import { TabBarDock } from "./tab-bar-dock";
import { usePageMotion } from "./use-page-motion";

/** One page of the stack, with the row of its place's pages, told whether it is the one in front. */
function StackPage({ path, children }: { readonly path: string; readonly children: ReactNode }) {
  return (
    <IsInFrontContext value={useIsFocused()}>
      <PagesFrame pathname={path}>{children}</PagesFrame>
    </IsInFrontContext>
  );
}

/**
 * Native: the screen container and the navigator's background take the surface colour of the current
 * scheme from the tokens, so a screen that has not drawn yet shows the midnight canvas, never the
 * navigator's light default; on a tablet the chrome (staff rail or client top navigation) sits around
 * the stack. The phone's tab bar lies over the stack (`TabBarDock`), so it stays put while the pages move
 * beneath it, each the way it came (`usePageMotion`); the row of pages of the team's new menu belongs to its
 * page and moves with it (`PagesFrame`). A screen that throws while drawing shows `ScreenCrash` in its place, inside the stack,
 * so the navigator and the chrome survive it (expo-router 58's per-screen boundary, D-160). The team's light pages
 * have a light container, and the phone's clock in midnight while one is in front.
 */
export function AppStack() {
  const { resolved } = useTheme();
  const groundAt = useGroundAt();
  const windowGround = groundAt(usePathname());
  const surfaceOf = { night: colors.surface[resolved], day: surfaceScopes["on-day"].surface };
  const surface = surfaceOf[windowGround];
  const theme = useMemo(() => navigationTheme(resolved, surface), [resolved, surface]);
  const motionOf = usePageMotion();
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={windowGround === "day" ? "dark" : "light"} />
      <AppChrome>
        <TabBarDock bar={<AppTabBar />}>
          <Stack
            screenOptions={({ route }) => ({
              headerShown: false,
              contentStyle: { backgroundColor: surfaceOf[groundAt(routePath(route.name))] },
              ...motionOf(route.key),
            })}
            screenLayout={({ route, children }) => (
              <StackPage path={routePath(route.name, route.params)}>{children}</StackPage>
            )}
            unstable_screenErrorBoundary={ScreenCrash}
          />
        </TabBarDock>
      </AppChrome>
    </ThemeProvider>
  );
}
