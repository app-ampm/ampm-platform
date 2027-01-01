import { variants } from "../../lib/variants";

/**
 * The page is one tree at every width, so the form never remounts and keeps what was typed; each
 * arrangement (`SignInLayoutMode`) only swaps these classes. `isWelcome` is the page everybody comes in by: its photograph
 * fills the window at a desk, behind a panel with the form, and the upper half of a phone.
 */

/** The screen's own gutters give way: the picture runs to the edges, the form keeps its own padding. */
export const signInContentStyles = "grow gap-0 p-0 md:gap-0 md:px-0 lg:px-0";

/** Around the picture, what stands on it and the form. */
export const signInFrameStyles = variants("grow", {
  variants: { mode: { phone: "flex-col", band: "flex-col", split: "flex-row" } },
});

/** The photograph, and its ground while it loads. */
export const signInPictureStyles = variants("overflow-hidden bg-surface-inset", {
  variants: {
    mode: { phone: "h-64", band: "h-72", split: "flex-picture" },
    isWelcome: { true: "", false: "" },
  },
  compoundVariants: [
    { mode: "phone", isWelcome: true, className: "absolute inset-x-0 top-0 h-112" },
    { mode: "split", isWelcome: true, className: "absolute inset-0 flex-none" },
  ],
});

/** On the photograph: the wordmark at its top left and, on a desk's welcome, what AMPM is at its foot. */
export const signInWordsStyles = variants("", {
  variants: {
    mode: { phone: "absolute left-5 top-0", band: "absolute left-10 top-0", split: "" },
    isWelcome: { true: "", false: "" },
  },
  compoundVariants: [
    { mode: "phone", isWelcome: true, className: "left-6" },
    { mode: "split", isWelcome: false, className: "absolute left-12 top-0" },
    { mode: "split", isWelcome: true, className: "flex-1 justify-between gap-15 px-16 pb-15" },
  ],
});

/** The form's side: under the photograph on a phone, a column under it on a tablet, beside it at a desk. */
export const signInFormSideStyles = variants("", {
  variants: {
    mode: {
      phone: "grow px-5",
      band: "grow items-center px-6 pt-10",
      split: "flex-1 items-center justify-center px-18 pt-12",
    },
    isWelcome: { true: "", false: "" },
  },
  compoundVariants: [
    // On the photograph's dark foot, from the bottom of the window up.
    { mode: "phone", isWelcome: true, className: "justify-end px-6 pt-56" },
    { mode: "split", isWelcome: true, className: "w-panel flex-none bg-surface px-16 pt-15" },
  ],
});

/** The column of title, form and what follows it: 480 at most. */
export const signInColumnStyles = variants("w-full gap-5", {
  variants: { mode: { phone: "", band: "max-w-form", split: "max-w-form" } },
});

/** Round the form itself, which the keyboard leaves in sight down to its button: spaced as the column is. */
export const signInFieldsStyles = "gap-5";

/** The title: 42 on a phone and 60 at a desk; 50 on the welcome, whose largest words stand on the photograph. */
export const signInTitleStyles = variants("", {
  variants: {
    mode: { phone: "text-5xl", band: "text-5.5xl", split: "text-6xl" },
    isWelcome: { true: "text-5.5xl", false: "" },
  },
});
