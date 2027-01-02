import * as library from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";

import { ThemeProvider, ToastProvider } from "@ampm/ui";

import { changes } from "@/lib/changes";

import { settled } from "./settled";

type Query = (what: unknown, options?: unknown, waiting?: unknown) => unknown;
const isQuery = (value: unknown): value is Query => typeof value === "function";

/**
 * Testing Library's queries, whose `findBy…` hands over what it found once the page has come to rest (./settled). It looks
 * once more then, as what it found first may have been drawn anew: a row that can only be read becomes another one once the
 * reader is known to have the right to press it.
 */
function atRest<Queries extends object>(queries: () => Queries): Queries {
  const named = (name: string | symbol): unknown => Reflect.get(queries(), name);
  return new Proxy({} as Queries, {
    get(_, name) {
      const find = named(name);
      if (typeof name !== "string" || !name.startsWith("find") || !isQuery(find)) return find;
      return async (...asked: Parameters<Query>): Promise<unknown> => {
        const found = await find(...asked);
        await settled();
        const look = named(name.replace("find", "get"));
        if (!isQuery(look)) return found;
        try {
          return look(asked[0], asked[1]);
        } catch {
          // It was there for a moment only, and the test knows best what it wants of it.
          return found;
        }
      };
    },
  });
}

/** What the page shows now; the library puts another in its place at every render. */
export const screen: typeof library.screen = atRest(() => library.screen);

/** The same inside one part of the page. */
export const within: typeof library.within = (part) => {
  const queries = library.within(part);
  return atRest(() => queries);
};

/** Waits until it holds, and then until the page has come to rest. */
export const waitFor: typeof library.waitFor = async (expectation, options) => {
  const result = await library.waitFor(expectation, options);
  await settled();
  return result;
};

function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider initialPreference="light">
      <ToastProvider changes={changes}>{children}</ToastProvider>
    </ThemeProvider>
  );
}

/**
 * Renders a screen under the providers the app mounts in `_layout.tsx` (theme, toasts). A screen that
 * also needs API data renders through `renderWithApi` (./api), which adds the `ApiProvider`. A toast
 * left on screen needs no dismissing: the cleanup after each test unmounts the providers, and the
 * toast provider clears its timers as it goes.
 */
export function renderWithProviders(ui: ReactElement, options?: library.RenderOptions) {
  return library.render(ui, { wrapper: Providers, ...options });
}

/**
 * Presses what may only be read at first: a row can be on the page before the answer that says it may be pressed.
 *
 *   await pressWhenReady("room-edit");
 */
export async function pressWhenReady(testID: string): Promise<void> {
  await waitFor(() => expect(screen.getByTestId(testID)).toBeEnabled());
  await library.fireEvent.press(screen.getByTestId(testID));
}

export * from "@testing-library/react-native";
