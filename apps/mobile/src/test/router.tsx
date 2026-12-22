import type { ComponentType } from "react";
import { Stack } from "expo-router";
import { renderRouter } from "expo-router/testing-library";

import { ApiProvider } from "@ampm/api-client";
import { ThemeProvider, ToastProvider } from "@ampm/ui";

import { createTestQueryClient, pendingFetch, TEST_API_BASE, type FetchFn } from "./api";

export interface RenderPagesOptions {
  /** The address the app opens at: "/enquiries". */
  readonly initialUrl: string;
  /** Answers the pages' requests; none answers when left out. */
  readonly fetchImpl?: FetchFn | undefined;
}

/**
 * Renders pages by their address under the app's own router and providers, for what only the router
 * does: the way back, a page that asks before it is left, where a save goes on to. A screen's other
 * tests stay with `renderWithApi` (./api).
 *
 *   const app = await renderPages({ leads: Leads, "leads/[id]": Lead }, { initialUrl: "/leads" });
 *   expect(app.getPathname()).toBe("/leads");
 */
export function renderPages(
  pages: Readonly<Record<string, ComponentType>>,
  { initialUrl, fetchImpl = pendingFetch }: RenderPagesOptions,
) {
  const queryClient = createTestQueryClient();
  const Layout = () => (
    <ApiProvider baseUrl={TEST_API_BASE} fetch={fetchImpl} queryClient={queryClient}>
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </ToastProvider>
      </ThemeProvider>
    </ApiProvider>
  );
  return renderRouter({ _layout: Layout, ...pages }, { initialUrl });
}
