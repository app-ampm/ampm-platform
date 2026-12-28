import type { PageHref } from "../link/page-press";

/** A page of the place that is open: "Client accounts" of Clients. */
export interface PageMenuItem {
  /** Stable identity, handed back to `onSelect`. */
  readonly key: string;
  readonly label: string;
  /** The page's address, which makes it a real link in a browser; `onSelect` still opens it. */
  readonly href?: PageHref | undefined;
  /** What waits for the person there, on gold. */
  readonly badge?: number | undefined;
  /** A quiet number: the notices they have not seen. */
  readonly count?: number | undefined;
  /** The heading it stands under in the list; pages of one group follow each other. */
  readonly group?: string | undefined;
  /** Begins a part of its own: a line and more room keep it off the pages before it, so that nobody opens it by mistake. */
  readonly isApart?: boolean | undefined;
}

/** What the list and the row of chips both take. */
export interface PageMenuProps {
  /** The place's name: it heads the list, and names the landmark for a screen reader ("Pages of Clients"). */
  readonly place: string;
  readonly pages: readonly PageMenuItem[];
  /** The key of the page that shows. */
  readonly activeKey: string;
  /** Called with the pressed page's key; the app navigates. */
  readonly onSelect: (key: string) => void;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}
