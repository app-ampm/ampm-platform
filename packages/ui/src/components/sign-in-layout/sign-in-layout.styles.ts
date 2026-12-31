import { variants } from "../../lib/variants";

/**
 * The page is one tree at every width, so the form never remounts and keeps what was typed; each
 * arrangement (`SignInLayoutMode`) only swaps these classes.
 */

/** The screen's own gutters give way: the picture runs to the edges, the form keeps its own padding. */
export const signInContentStyles = "grow gap-0 p-0 md:gap-0 md:px-0 lg:px-0";

/** Around the picture and the form. */
export const signInFrameStyles = variants("grow", {
  variants: { mode: { phone: "flex-col", band: "flex-col", split: "flex-row" } },
});

/** Behind the photograph while it loads. */
export const signInPictureStyles = variants("overflow-hidden bg-surface-inset", {
  variants: { mode: { phone: "h-96", band: "h-72", split: "flex-1" } },
});

/** The wordmark, at the top left of the photograph. */
export const signInBrandStyles = "absolute left-6 top-0 md:left-10";

/** The form's side: on a phone its title stands on the photograph's dark foot; else a column beside or under it. */
export const signInFormSideStyles = variants("scope-ready", {
  variants: {
    mode: {
      phone: "-mt-20 grow px-6",
      band: "grow items-center px-6 pt-10",
      split: "flex-1 items-center justify-center px-6 py-12",
    },
  },
});

/** The column of title, form and what follows it: 460 at most for a client, 440 for the team. */
export const signInColumnStyles = variants("w-full gap-5", {
  variants: { mode: { phone: "", band: "max-w-md", split: "max-w-md" } },
});

/** Round the form itself, which the keyboard leaves in sight down to its button: spaced as the column is. */
export const signInFieldsStyles = "gap-5";

/** The title: 50 on a phone, 76 for a client and 60 for the team beside the picture. */
export const signInTitleStyles = variants("", {
  variants: {
    mode: { phone: "text-5.5xl", band: "text-5.5xl", split: "text-6xl" },
    audience: { client: "", team: "" },
  },
  compoundVariants: [
    { mode: "phone", audience: "team", className: "text-5xl" },
    { mode: "split", audience: "client", className: "text-6.5xl" },
  ],
});
