"use client";

import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";

import { ivoryPillRingStyles } from "@/components/site/site.styles";
import { SkipLink } from "@/components/site/skip-link";

import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_LANGUAGES, useRsvpLanguage } from "./rsvp-language";

/**
 * Hindi's own name in the greeting's typeface, which the invitation has already. In the reading one it would cost
 * everybody who reads English 120 KB for a word.
 */
const FACES = { en: "", hi: "font-devanagari" } as const;

/**
 * English or Hindi, as a switch on the picture of the invitation (ARsvp1): the one that is on stands on ivory. Each is
 * named in its own language, for somebody who reads no other.
 *
 *   <InvitationFrame corner={<LanguageSwitch />} …>
 */
export function LanguageSwitch() {
  const { language: shown, choose } = useRsvpLanguage();
  return (
    <div role="group" aria-label="Language, भाषा" className="flex rounded-full bg-surface/80">
      {RSVP_LANGUAGES.map(({ language, name }) => {
        const isShown = language === shown;
        return (
          <button
            key={language}
            type="button"
            lang={language}
            aria-pressed={isShown}
            onClick={() => choose(language)}
            className={cn(
              "flex min-h-touch min-w-touch items-center justify-center rounded-full px-4.5",
              focusRingStyles,
              isShown && ["on-ivory bg-surface", ivoryPillRingStyles],
            )}
          >
            <span className={cn(textStyles({ variant: "label" }), FACES[language])}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The other language, in its own words, at the foot of a page that stands alone (ARsvpGone).
 *
 *   <ReadInOther />
 */
export function ReadInOther() {
  const { language: shown, choose } = useRsvpLanguage();
  return RSVP_LANGUAGES.filter(({ language }) => language !== shown).map(({ language, read }) => (
    <button
      key={language}
      type="button"
      lang={language}
      onClick={() => choose(language)}
      className={cn(
        linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
        focusRingStyles,
        FACES[language],
        "min-h-touch self-start rounded-sm",
      )}
    >
      {read}
    </button>
  ));
}

/** The keyboard's first stop, in the page's language. */
export function RsvpSkipLink() {
  return <SkipLink words={useRsvpCopy().skip} />;
}
