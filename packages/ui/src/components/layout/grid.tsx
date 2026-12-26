import { Children, isValidElement, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent, type ViewProps } from "react-native";

import { useBreakpoint } from "../../hooks/use-breakpoint";
import { useIsClient } from "../../hooks/use-is-client";
import { cn } from "../../lib/cn";
import { gapClass, type Gap } from "./layout.styles";

/** Columns per window: on a phone, from 768, from 1024 and from 1280. */
export interface GridColumns {
  readonly base?: number | undefined;
  readonly md?: number | undefined;
  readonly lg?: number | undefined;
  /** As many as from 1024 unless said. */
  readonly xl?: number | undefined;
}

export interface GridProps extends Omit<ViewProps, "children"> {
  readonly children?: ReactNode;
  /** Default 1 on a phone, 2 from 768, 3 from 1024 (D3's destination tiles). */
  readonly columns?: GridColumns | undefined;
  /** Between the cells, across and down (default 4.5: the mocks' 18). */
  readonly gap?: Gap | undefined;
  /**
   * The least a cell reads well at, in points. The columns follow the window, and beside a menu the page is narrower
   * than that: where so many cells do not fit it, the grid takes half as many.
   */
  readonly narrowest?: number | undefined;
  readonly className?: string;
}

/** Points in one step of the gap scale. */
const STEP = 4;

function useColumnCount(columns: GridColumns | undefined): number {
  const isClient = useIsClient();
  const { atLeast } = useBreakpoint();
  const base = columns?.base ?? 1;
  const md = columns?.md ?? 2;
  if (!isClient || !atLeast("md")) return Math.max(1, base);
  if (!atLeast("lg")) return Math.max(1, md);
  const lg = columns?.lg ?? 3;
  return Math.max(1, atLeast("xl") ? (columns?.xl ?? lg) : lg);
}

interface Fit {
  readonly narrowest: number | undefined;
  readonly gap: Gap;
}

/** `count` columns, or half and half again while they are narrower than they may be. The measure is the grid's own. */
function useFittingCount(count: number, { narrowest, gap }: Fit) {
  const [room, setRoom] = useState<number>();
  if (narrowest === undefined) return { count, measure: undefined };
  const measure = {
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => setRoom(nativeEvent.layout.width),
  };
  if (room === undefined) return { count, measure };
  const widthOf = (cells: number): number => (room - (cells - 1) * gap * STEP) / cells;
  let fitting = count;
  while (fitting > 1 && widthOf(fitting) < narrowest) fitting = Math.ceil(fitting / 2);
  return { count: fitting, measure };
}

/** The children in rows of `count`; the last row is padded so every cell keeps the same width. */
function rowsOf(cells: readonly ReactNode[], count: number): (ReactNode | null)[][] {
  const rows: (ReactNode | null)[][] = [];
  for (let start = 0; start < cells.length; start += count) {
    const row: (ReactNode | null)[] = cells.slice(start, start + count);
    while (row.length < count) row.push(null);
    rows.push(row);
  }
  return rows;
}

/**
 * Cards in equal columns that follow the window: one on a phone, two from 768, three from 1024 by
 * default (tiles, media thumbnails, a shortlist). Empty children (null, false) take no cell.
 *
 *   <Grid columns={{ md: 2, lg: 4 }}>
 *     {photos.map((photo) => <MediaTile key={photo.id} photo={photo} />)}
 *   </Grid>
 */
export function Grid({ children, columns, gap = 4.5, narrowest, className, ...rest }: GridProps) {
  const { count, measure } = useFittingCount(useColumnCount(columns), { narrowest, gap });
  const cells = Children.toArray(children);
  return (
    <View className={cn("flex-col", gapClass[gap], className)} {...rest} {...measure}>
      {rowsOf(cells, count).map((row, rowIndex) => (
        <View key={rowIndex} className={cn("flex-row items-stretch", gapClass[gap])}>
          {row.map((cell, cellIndex) => (
            <View
              key={isValidElement(cell) && cell.key !== null ? cell.key : `empty-${cellIndex}`}
              className="min-w-0 flex-1 basis-0"
            >
              {cell}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
