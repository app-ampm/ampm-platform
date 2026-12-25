"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { householdLanguage, type HouseholdLanguage } from "@ampm/core";

import { keep, readKept, tabStorage } from "@/lib/tab-link";

/*
 * Which language the guest pages speak (W-6, AC-16.4, D-371): the one the guest pressed, kept in the tab; before that,
 * Hindi for a household AMPM knows to read it or a browser set to it; and English otherwise.
 */

export const RSVP_LANGUAGE_KEY = "ampm.rsvp.language";

/** Each language by its own name, and the words that offer it to somebody reading the other. */
export const RSVP_LANGUAGES = [
  { language: "en", name: "English", read: "Read in English" },
  { language: "hi", name: "हिन्दी", read: "हिन्दी में पढ़ें" },
] as const satisfies readonly {
  readonly language: HouseholdLanguage;
  readonly name: string;
  readonly read: string;
}[];

/** The language on screen, and how it changes. */
export interface RsvpLanguage {
  readonly language: HouseholdLanguage;
  readonly choose: (language: HouseholdLanguage) => void;
  /** What the household reads, as AMPM knows it: taken only while nobody has pressed one. */
  readonly suggest: (language: HouseholdLanguage) => void;
}

/** English where nothing says otherwise: the shared parts of a page may stand outside the guest pages in a test. */
const RsvpLanguageContext = createContext<RsvpLanguage>({
  language: "en",
  choose: () => undefined,
  suggest: () => undefined,
});

/** The tab's language, held outside React because the server cannot know it: its page is English until this is read. */
function languageStore() {
  // What was pressed, also where the browser refuses the tab's storage.
  let pressed: HouseholdLanguage | null = null;
  const listeners = new Set<() => void>();
  const chosen = () =>
    pressed ?? householdLanguage.safeParse(readKept(tabStorage(), RSVP_LANGUAGE_KEY)).data ?? null;
  const choose = (language: HouseholdLanguage) => {
    pressed = language;
    keep(tabStorage(), RSVP_LANGUAGE_KEY, language);
    listeners.forEach((listener) => listener());
  };
  return {
    choose,
    suggest: (language: HouseholdLanguage) => {
      if (language !== "en" && chosen() === null) choose(language);
    },
    read: (): HouseholdLanguage =>
      chosen() ?? (window.navigator.language.startsWith("hi") ? "hi" : "en"),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const onTheServer = (): HouseholdLanguage => "en";

/** Tells the browser: a screen reader takes the voice of the page's language, and the tab its title (WCAG 3.1.1). */
function usePageLanguage(language: HouseholdLanguage, title: string): void {
  useEffect(() => {
    const page = document.documentElement;
    const before = { lang: page.lang, title: document.title };
    page.lang = language;
    document.title = title;
    return () => {
      page.lang = before.lang;
      document.title = before.title;
    };
  }, [language, title]);
}

export interface RsvpLanguageProviderProps {
  /** The pages' title in each language. */
  readonly titles: Readonly<Record<HouseholdLanguage, string>>;
  readonly children: ReactNode;
}

/**
 * Holds the guest pages' language, for everything under it.
 *
 *   <RsvpLanguageProvider titles={RSVP_TITLES}>{children}</RsvpLanguageProvider>
 */
export function RsvpLanguageProvider({ titles, children }: RsvpLanguageProviderProps) {
  const [{ choose, suggest, read, subscribe }] = useState(languageStore);
  const language = useSyncExternalStore(subscribe, read, onTheServer);
  usePageLanguage(language, titles[language]);
  const value = useMemo(() => ({ language, choose, suggest }), [language, choose, suggest]);
  return <RsvpLanguageContext.Provider value={value}>{children}</RsvpLanguageContext.Provider>;
}

/** The language on screen, and how it changes: `const { language, choose } = useRsvpLanguage();` */
export const useRsvpLanguage = (): RsvpLanguage => useContext(RsvpLanguageContext);
