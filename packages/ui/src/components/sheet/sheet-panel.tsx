import type { ReactNode } from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TypedFormContext, useTypedFieldInView } from "../../hooks/use-typed-field-in-view";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import { ScrollMovesProvider, useScrollMoves } from "../long-rows";
import { Text } from "../text";

// A sheet below 768 and a centred dialog from there, on every platform (docs/design/dusk.md
// §4): a phone, or a narrow browser window, slides a sheet up from the bottom edge; a tablet or a
// desktop has no edge to reach for, so an edit or a confirm is a panel in the middle of the scrim. The
// width decides, not the platform, so a narrow window gets the phone's sheet. Only the layout differs —
// same panel, scrim, title and close — and the tree is the same, so a form inside keeps what was typed
// when the window crosses 768.

const SIZE = { auto: "max-h-full", half: "h-1/2", full: "h-full rounded-t-none" } as const;

/** A sheet to fill in is a panel; one that asks for a yes is the ivory card. */
const FILL = { panel: "on-night bg-surface-elevated", ivory: "on-ivory bg-surface" } as const;
export type SheetTone = keyof typeof FILL;

/** A title names somebody's own thing, which can be long; the rest of the sheet still has to fit under it. */
const TITLE_LINES = 4;

/** It gives way to a toast above it (`SheetWindow`), its body scrolling in what is left. */
const GIVES_WAY = "shrink";

/** The bottom-sheet panel (a phone): 20 inside. */
const PANEL = "rounded-t-lg px-5 pt-3";

/**
 * The centred-dialog panel (768 and up): a comfortable form width with 28 inside,
 * and a height capped to the viewport (the container's padding) so long forms scroll inside.
 */
const DIALOG_PANEL = "max-h-full w-full self-center rounded-lg px-7 pt-6";
/** One that is looked at rather than filled in, as a hotel's pictures are, takes more of the window. */
const DIALOG_WIDTH = { form: "max-w-lg", wide: "max-w-5xl" } as const;

/** Where a panel stands in the window: in the middle as a dialog, else at the bottom edge. */
export const sheetPlace = (isDialog: boolean): string =>
  isDialog ? "items-center justify-center" : "justify-end";

/** What the window keeps clear round a dialog; a sheet runs to the edges. */
export const sheetMargin = (isDialog: boolean): string => (isDialog ? "p-6" : "");

function SheetHeader({
  title,
  closeLabel,
  onClose,
  handle,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  /** The drag handle: a bottom sheet is dragged, a centred dialog is not. */
  handle: boolean;
}) {
  return (
    <>
      {handle ? <View className="mb-3 h-1 w-10 self-center rounded-full bg-field-edge" /> : null}
      <View className="mb-2 flex-row items-center justify-between gap-2">
        <Text variant="heading" className="flex-1" numberOfLines={TITLE_LINES}>
          {title}
        </Text>
        <Button
          variant="ghost"
          size="sm"
          icon="x"
          accessibilityLabel={closeLabel}
          onPress={onClose}
        />
      </View>
    </>
  );
}

/** The field in focus, where it listens, and the long list both hear the sheet scroll. */
const tellingBoth = (field: ScrollViewProps["onScroll"], rows: () => void): ScrollViewProps => ({
  onScroll: (event) => {
    field?.(event);
    rows();
  },
  scrollEventThrottle: 16,
});

type SheetBodyProps = Pick<SheetPanelProps, "children" | "footer" | "testID">;

function SheetBody({ children, footer, testID }: SheetBodyProps) {
  const { scroll, typedForm, ...list } = useTypedFieldInView({ endsWithButton: !footer });
  // Its own, never the page's beneath: a long list in the sheet moves with the sheet.
  const { moves, onScroll } = useScrollMoves();
  return (
    <>
      <ScrollView
        ref={scroll}
        {...list}
        {...(onScroll ? tellingBoth(list.onScroll, onScroll) : undefined)}
        // Larger than its content by the ring round a field in focus, which the scrolling would cut off.
        className="-mx-1.5 -mt-1.5 shrink"
        contentContainerClassName="gap-3 px-1.5 pb-2 pt-1.5"
        keyboardShouldPersistTaps="handled"
        testID={testID ? `${testID}-scroll` : undefined}
      >
        <TypedFormContext value={typedForm}>
          <ScrollMovesProvider value={moves}>{children}</ScrollMovesProvider>
        </TypedFormContext>
      </ScrollView>
      {footer ? <View className="gap-2 pt-3">{footer}</View> : null}
    </>
  );
}

export interface SheetPanelProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode | undefined;
  readonly onClose: () => void;
  readonly testID: string | undefined;
  readonly isDialog: boolean;
  readonly size: keyof typeof SIZE;
  readonly tone: SheetTone;
  readonly isWide?: boolean | undefined;
  readonly closeLabel: string;
  /** A question stands over it, so a screen reader reads that alone. */
  readonly isCovered?: boolean | undefined;
}

/** The panel itself: a bottom sheet's or a dialog's shape, with the header, the body and the footer. */
export function SheetPanel({
  isDialog,
  size,
  tone,
  isWide = false,
  title,
  closeLabel,
  onClose,
  footer,
  children,
  testID,
  isCovered = false,
}: SheetPanelProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityElementsHidden={isCovered}
      importantForAccessibility={isCovered ? "no-hide-descendants" : "auto"}
      className={cn(
        FILL[tone],
        GIVES_WAY,
        isDialog ? cn(DIALOG_PANEL, DIALOG_WIDTH[isWide ? "wide" : "form"]) : cn(PANEL, SIZE[size]),
      )}
      // The home indicator's inset is a run-time number; the 16 above it is the class below.
      style={{ paddingBottom: isDialog ? 0 : insets.bottom }}
      testID={testID ? `${testID}-panel` : undefined}
    >
      <View
        className={cn("shrink", isDialog ? "pb-6" : "pb-4")}
        testID={testID ? `${testID}-content` : undefined}
      >
        <SheetHeader title={title} closeLabel={closeLabel} onClose={onClose} handle={!isDialog} />
        <SheetBody footer={footer} testID={testID}>
          {children}
        </SheetBody>
      </View>
    </View>
  );
}
