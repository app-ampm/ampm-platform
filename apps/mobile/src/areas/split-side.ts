import type { FunctionComponent } from "react";

import { splitArea, type Area } from "./split-area";

/** Every screen of a side with its props, read from the list the phone apps use. */
export type ScreensOf<Module> = {
  [Name in keyof Module]: Module[Name] extends FunctionComponent<infer Props> ? Props : never;
};

type Loaders<Props, Section extends string> = {
  readonly [Name in Section]: () => Promise<{
    readonly [Screen in keyof Props]?: FunctionComponent<Props[Screen] & object>;
  }>;
};

export interface Side<Props, Section extends string> {
  readonly screen: Area<Props>["screen"];
  /** Fetches one section, for the page that is about to open. */
  readonly preload: (section: Section) => Promise<void>;
  /** Fetches the sections one after the other, so the page on screen keeps the line to itself. */
  readonly preloadAll: () => Promise<void>;
}

/**
 * One side of the app in the sections a browser fetches by themselves (D-351): a page waits for its own section, not
 * for its whole side.
 *
 *   const team = splitSide<ScreensOf<typeof screens>, TeamSection>(TEAM_SECTIONS, { today: () => import("./team/today"), … });
 *   const LeadsListScreen = team.screen("LeadsListScreen");
 */
export function splitSide<Props, Section extends string>(
  sectionOf: { readonly [Name in keyof Props]: Section },
  loaders: Loaders<Props, Section>,
): Side<Props, Section> {
  const areas = new Map<Section, Area<Props>>();
  function areaOf(section: Section): Area<Props> {
    const area = areas.get(section) ?? splitArea<Props>(loaders[section]);
    areas.set(section, area);
    return area;
  }
  return {
    screen: (name) => areaOf(sectionOf[name]).screen(name),
    preload: (section) => areaOf(section).preload(),
    async preloadAll() {
      const sections: Section[] = Object.values(sectionOf);
      for (const section of new Set(sections)) await areaOf(section).preload();
    },
  };
}
