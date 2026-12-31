import type { Href } from "expo-router";

/**
 * The inbox's views (Admin-Inbox), kept in the address as `view` so they hold while conversations open
 * beside the queue and survive a refresh: the clients waiting for AMPM, the reader's own chats, the ones
 * nobody has taken, every open one, and the closed ones.
 */
export type ConsoleView = "waiting" | "mine" | "unassigned" | "active" | "closed";

export const CONSOLE_VIEWS: ReadonlyArray<{ readonly value: ConsoleView; readonly label: string }> =
  [
    { value: "waiting", label: "Waiting" },
    { value: "mine", label: "Mine" },
    { value: "unassigned", label: "No owner" },
    { value: "active", label: "Everyone" },
    { value: "closed", label: "Closed" },
  ];

type Param = string | string[] | undefined;

/** The `view` search param, or "waiting" for none or one this screen does not know. */
export function parseConsoleView(value: Param): ConsoleView {
  const text = Array.isArray(value) ? value[0] : value;
  return CONSOLE_VIEWS.find((view) => view.value === text)?.value ?? "waiting";
}

/** The `q` search param: whom the queue is searched for, or "" for nobody. */
export function parseWords(value: Param): string {
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim().slice(0, 100);
}

/** The inbox, or a conversation in it, with the view and the search carried along: `/chat/abc?view=mine`. */
export function consoleHref(view: ConsoleView, id?: string, words = ""): Href {
  const params = { ...(view === "waiting" ? {} : { view }), ...(words ? { q: words } : {}) };
  return id ? { pathname: "/chat/[id]", params: { id, ...params } } : { pathname: "/chat", params };
}
