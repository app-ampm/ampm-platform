import { act } from "./web";

/** How wide an element is and how far it sits from the start of its row. */
export interface FakeLayout {
  readonly widthOf: (node: HTMLElement) => number;
  readonly leftOf?: ((node: HTMLElement) => number) | undefined;
}

const observed = new Set<Element>();
let report: ((elements: readonly Element[]) => void) | undefined;

class FakeResizeObserver {
  constructor(callback: (entries: { target: Element }[]) => void) {
    report = (elements) => callback(elements.map((target) => ({ target })));
  }
  observe(node: Element) {
    observed.add(node);
  }
  unobserve(node: Element) {
    observed.delete(node);
  }
  disconnect() {
    observed.clear();
  }
}

/**
 * Stands in for the browser's layout, for a `*.web.test.tsx` that depends on `onLayout`: jsdom has no
 * sizes and no ResizeObserver. Call it before the file's first render (react-native-web keeps the first
 * observer it makes), then say which elements the browser reports with `reportLayout`.
 *
 *   beforeAll(() => fakeLayout({ widthOf: (node) => (node.role === "tab" ? 80 : 300) }));
 */
export function fakeLayout({ widthOf, leftOf = () => 0 }: FakeLayout): void {
  const own = { configurable: true };
  Object.defineProperty(window, "ResizeObserver", { ...own, value: FakeResizeObserver });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    ...own,
    get(this: HTMLElement) {
      return widthOf(this);
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetLeft", {
    ...own,
    get(this: HTMLElement) {
      return leftOf(this);
    },
  });
}

/**
 * Tells the page that these elements changed size, as the browser does, and waits for it to measure
 * them; every observed element when none is named.
 *
 *   await reportLayout(allByRole(container, "tab").slice(0, 1));
 */
export async function reportLayout(elements: readonly Element[] = [...observed]): Promise<void> {
  await act(async () => {
    report?.(elements.filter((element) => observed.has(element)));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
