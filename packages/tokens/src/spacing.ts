/**
 * Spacing on the 4px scale (`p-2` = 8px, `gap-4` = 16px), in rem so the web honours the user's
 * font size; NativeWind inlines rem at 16 on native (apps/mobile/metro.config.js) so both platforms
 * agree. Arbitrary values are forbidden; a missing step is added here. The half steps are the boards':
 * 6, 10 and 14 (gaps and chip padding), 18 (the phone gutter), 22 (a card's padding), 26 (a
 * checkbox), 50 (a field's height) and 52 (a button's height, and the width of a switch and of the active tab's pill).
 */
export const spacing = {
  "0": "0px",
  px: "1px",
  "0.5": "0.125rem",
  "1": "0.25rem",
  "1.25": "0.3125rem", // 5 · round the areas of the portal's navigation
  "1.5": "0.375rem",
  "2": "0.5rem",
  "2.5": "0.625rem",
  "3": "0.75rem",
  "3.5": "0.875rem",
  "4": "1rem",
  "4.5": "1.125rem",
  "5": "1.25rem",
  "5.5": "1.375rem",
  "6": "1.5rem",
  "6.5": "1.625rem",
  "7": "1.75rem",
  "7.5": "1.875rem",
  "8": "2rem",
  "9": "2.25rem",
  "9.5": "2.375rem", // 38 · a page's row in the menu
  "10": "2.5rem",
  "11": "2.75rem",
  "11.5": "2.875rem", // 46 · an area's row in the menu, a section tab
  "12": "3rem",
  "12.5": "3.125rem",
  "13": "3.25rem",
  "14": "3.5rem",
  "14.5": "3.625rem", // 58 · a code's cell on a phone
  "15": "3.75rem",
  "15.5": "3.875rem", // 62 · the picture in a row, at a desk
  "16": "4rem",
  "16.5": "4.125rem", // 66 · a code's cell at a desk, a field of the venue search
  "17": "4.25rem", // 68 · a row of a list
  "18": "4.5rem",
  "20": "5rem",
  "21": "5.25rem", // 84 · the width of the picture in a row, at a desk
  "24": "6rem",
  "26": "6.5rem", // 104 · above and below a part of a website page
  "28": "7rem",
  "30": "7.5rem", // 120 · a hotel's picture, three across a phone
  "32": "8rem",
  "36": "9rem",
  "40": "10rem",
  "48": "12rem",
  "52": "13rem", // 208 · a picture across a phone
  "56": "14rem",
  "64": "16rem",
  "72": "18rem",
  "80": "20rem",
  "96": "24rem",
  "112": "28rem",
  "120": "30rem", // 480 · a place's picture on the website
  "130": "32.5rem", // 520 · a photograph across the website with words at its foot
  "150": "37.5rem", // 600 · a place on the destinations page
  "160": "40rem", // 640 · a design at its largest, at a desk
} as const;

/**
 * Named sizes: the minimum touch target (44px: `min-h-touch`, `h-touch`, `w-touch`), the team's
 * navigation rail (268px: `w-rail`), the list of a place's pages beside the folded rail (236px: `w-pages`),
 * the list column beside a detail (432px: `w-list`), a form beside a picture (480px: `max-w-form`), the panel over the
 * sign-in's picture (540px: `w-panel`), the website's opening photograph (820px: `min-h-hero`) and the desktop
 * boards' frame (1440px: `max-w-frame`), which caps a portal page, its gutters included, and the
 * portal's top navigation on wider windows; `max-w-half` and `max-w-two-thirds` are parts of it (720px, 960px), for
 * the words of a part that runs to the window's edge.
 */
export const sizes = {
  touch: "2.75rem",
  rail: "16.75rem",
  pages: "14.75rem",
  list: "27rem",
  form: "30rem",
  panel: "33.75rem",
  hero: "51.25rem",
  frame: "90rem",
  half: "45rem",
  "two-thirds": "60rem",
} as const;

/** `flex-picture`: a picture's share of the width beside a form (`flex-1`), 760 to its 680 at 1440. */
export const flexShares = { picture: "1.42 1 0%" } as const;

/**
 * The spacing steps in pixels (rem at 16, as NativeWind inlines it), for the layout maths a class
 * cannot express, such as a safe-area inset plus a gap: `insets.bottom + spacingPx["6.5"]`.
 */
export const spacingPx = Object.fromEntries(
  Object.entries(spacing).map(([step, value]) => [
    step,
    value.endsWith("rem") ? Number.parseFloat(value) * 16 : Number.parseFloat(value),
  ]),
) as Record<keyof typeof spacing, number>;
