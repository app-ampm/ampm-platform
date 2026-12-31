import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useWindowDimensions, View, type ViewInstance } from "react-native";

import { heightsOf, windowAt, type RowWindow } from "./row-window";
import { useScrollMovesHere } from "./scroll-moves";

export interface RowGroupsProps {
  /** How many rows each group has. */
  readonly sizes: readonly number[];
  readonly renderGroup: (index: number) => ReactNode;
}

/** The window over the groups, kept as the page scrolls, as groups are measured and as the list gets longer. */
function useRowWindow(sizes: readonly number[]) {
  const moves = useScrollMovesHere();
  const { height: windowHeight } = useWindowDimensions();
  const list = useRef<ViewInstance>(null);
  const measured = useRef(new Map<number, number>());
  const isAsked = useRef(false);
  const [shown, setShown] = useState<RowWindow>(() =>
    windowAt(heightsOf(sizes, new Map()), 0, windowHeight),
  );
  const look = (): void => {
    if (isAsked.current || !moves) return;
    isAsked.current = true;
    list.current?.measureInWindow((_x, top) => {
      isAsked.current = false;
      const next = windowAt(heightsOf(sizes, measured.current), top, windowHeight);
      setShown((now) => (now.first === next.first && now.last === next.last ? now : next));
    });
  };
  const latest = useRef(look);
  useEffect(() => {
    latest.current = look;
  });
  useEffect(() => moves?.listen(() => latest.current()), [moves]);
  const measure = useCallback(
    (index: number, height: number): void => void measured.current.set(index, height),
    [],
  );
  // A page that does not say when it scrolls draws every row.
  return { list, look, measure, shown: moves ? shown : null };
}

interface DrawnGroupProps extends Pick<RowGroupsProps, "renderGroup"> {
  readonly index: number;
  readonly measure: (index: number, height: number) => void;
}

/** A group near the window, drawn once however far the page scrolls while it stays near. */
const DrawnGroup = memo(function DrawnGroup({ index, measure, renderGroup }: DrawnGroupProps) {
  return (
    <View onLayout={({ nativeEvent }) => measure(index, nativeEvent.layout.height)}>
      {renderGroup(index)}
    </View>
  );
});

/**
 * The groups of a long list on a phone: those near the window drawn, the others an empty stretch as tall as they were,
 * so the page keeps its length and its place. A browser leaves them out by itself (`row-groups.web.tsx`).
 */
export function RowGroups({ sizes, renderGroup }: RowGroupsProps) {
  const { list, look, measure, shown } = useRowWindow(sizes);
  return (
    <View ref={list} onLayout={look} collapsable={false}>
      {sizes.map((size, index) =>
        shown === null || (index >= shown.first && index <= shown.last) ? (
          <DrawnGroup key={index} index={index} measure={measure} renderGroup={renderGroup} />
        ) : (
          <View
            key={index}
            style={{ height: heightAt(shown, index, size) }}
            testID="rows-left-out"
          />
        ),
      )}
    </View>
  );
}

/** Rows that came since the window was last reckoned have no height in it yet. */
const heightAt = ({ heights }: RowWindow, index: number, size: number): number =>
  heights[index] ?? heightsOf([size], new Map())[0] ?? 0;
