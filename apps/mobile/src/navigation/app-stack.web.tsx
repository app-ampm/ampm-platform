import { Stack, ThemeProvider, usePathname } from "expo-router";
import { useEffect } from "react";

import { useMe } from "@ampm/api-client";
import { PageHoldContext, type Ground } from "@ampm/ui";

import { AppChrome } from "./app-chrome";
import { KeptScreen } from "./kept-screen";
import { MainPart } from "./main-part";
import { navigationTheme } from "./navigation-theme";
import { useGroundAt } from "./page-ground";
import { PageFocus } from "./page-focus";
import { PageHold } from "./page-hold";
import { PageSheets } from "./page-sheets";
import { PagesFrame } from "./pages-frame";
import { ScreenCrash } from "./screen-crash";
import { SkipLink } from "./skip-link";
import { hasTeamLook } from "./team-look";
import { usePageTitle } from "./use-page-title";

/**
 * The navigator's own background stays transparent on the web, so nothing it draws can show through
 * as a light flash while a screen mounts. Festival Night's two schemes hold the same values, so the
 * remaining theme colours are the same whichever one is read before hydration.
 */
const WEB_THEME = navigationTheme("dark", "transparent");

/** What the browser draws itself, the scrollbars and a date's calendar, is light on the light pages; global.css says dark. */
function useBrowserParts(ground: Ground): void {
  useEffect(() => {
    document.documentElement.style.colorScheme = ground === "day" ? "light" : "";
  }, [ground]);
}

/**
 * Web: the server cannot know the scheme, so no colour is decided in JavaScript here; the screen
 * container and the navigator's background stay transparent and the page background comes from
 * global.css through the tokens' CSS variables, which switch with the `dark` class without a
 * hydration mismatch. The chrome around the stack (staff rail, client top navigation) is drawn with
 * classes only, after hydration. A screen that throws while drawing shows `ScreenCrash` in its place,
 * as on native (D-160). Every press of the menu is a step of the browser's history here
 * (use-area-navigation.web.ts), so `KeptScreen` keeps only the last few screens drawn, and
 * `PageHold` keeps a page in place while a form over it has changes in it. A page's sheets go with it when
 * another comes in front (`PageSheets`). The browser's tab takes each
 * page's name, and its title the focus (`PageFocus`); the stack is the document's main part, which the first link
 * leads to past the menu. The pages of the open place, where the team's new menu has them in a row, lie over the whole
 * stack (`PagesFrame`).
 */
export function AppStack() {
  // Only what the frame has asked for already.
  const me = useMe({ enabled: false }).data;
  const pathname = usePathname();
  usePageTitle(hasTeamLook(me));
  useBrowserParts(useGroundAt()(pathname));
  return (
    <ThemeProvider value={WEB_THEME}>
      <SkipLink />
      <AppChrome>
        <PagesFrame pathname={pathname}>
          <MainPart>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: "transparent" },
              }}
              screenLayout={({ route, children }) => (
                <PageFocus>
                  <KeptScreen routeKey={route.key}>
                    <PageHoldContext value={PageHold}>
                      <PageSheets routeKey={route.key}>{children}</PageSheets>
                    </PageHoldContext>
                  </KeptScreen>
                </PageFocus>
              )}
              unstable_screenErrorBoundary={ScreenCrash}
            />
          </MainPart>
        </PagesFrame>
      </AppChrome>
    </ThemeProvider>
  );
}
