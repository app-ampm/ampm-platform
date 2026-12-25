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

/** Behind the picture, seen above the palace on the team's page and round the peacock. */
export const signInPictureStyles = variants("overflow-hidden", {
  variants: {
    mode: { phone: "", band: "h-72", split: "flex-1" },
    audience: { client: "bg-surface", team: "bg-surface-elevated" },
  },
});

/** A client's phone opens on the peacock, whole, under the wordmark. */
export const signInPeacockStyles = "h-52 w-full";
/** The team's phone opens on the fort; the form's sheet rises 32 over its foot. */
export const signInFortStyles = "h-80 w-full";
/** A picture that fills its frame. */
export const signInFillStyles = "absolute inset-0";
/** The palace along the foot of the team's sky. */
export const signInPalaceStyles = "absolute inset-x-0 bottom-0 h-3/5";

/** The wordmark: centred over the peacock, else at the top left of the picture. */
export const signInBrandStyles = variants("", {
  variants: {
    place: { centred: "items-center pb-5", corner: "absolute left-6 top-0 md:left-10" },
  },
});

/** The form's side: a sheet with round shoulders on a phone (paper for a client), a bare column beside or under the picture. */
export const signInFormSideStyles = variants("scope-ready", {
  variants: {
    mode: {
      phone: "grow rounded-t-3xl bg-surface px-6 pt-7",
      band: "grow items-center px-6 pt-10",
      split: "flex-1 items-center justify-center px-6 py-12",
    },
    audience: { client: "", team: "" },
  },
  compoundVariants: [
    { mode: "phone", audience: "client", className: "on-paper" },
    { mode: "phone", audience: "team", className: "-mt-8" },
  ],
});

/** The column of title, form and what follows it: 460 at most for a client, 440 for the team. */
export const signInColumnStyles = variants("w-full gap-5", {
  variants: { mode: { phone: "", band: "max-w-md", split: "max-w-md" } },
});

/** Round the form itself, which the keyboard leaves in sight down to its button: spaced as the column is. */
export const signInFieldsStyles = "gap-5";

/** The title: 36 on a phone, 52 for a client and 44 for the team beside the picture. */
export const signInTitleStyles = variants("", {
  variants: {
    mode: { phone: "text-4xl", band: "text-5xl", split: "text-5xl" },
    audience: { client: "", team: "" },
  },
  compoundVariants: [
    { mode: "phone", audience: "team", className: "text-3xl" },
    { mode: "split", audience: "client", className: "text-5.5xl" },
  ],
});
