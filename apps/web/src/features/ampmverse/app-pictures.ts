import type { StaticImageData } from "next/image";

import budget from "../../../assets/app/budget.jpg";
import budgetPhone from "../../../assets/app/budget-phone.jpg";
import compare from "../../../assets/app/compare.jpg";
import comparePhone from "../../../assets/app/compare-phone.jpg";
import design from "../../../assets/app/design.jpg";
import functions from "../../../assets/app/functions.jpg";
import functionsPhone from "../../../assets/app/functions-phone.jpg";
import home from "../../../assets/app/home.jpg";
import hotels from "../../../assets/app/hotels.jpg";
import reply from "../../../assets/app/reply.jpg";

/**
 * AMPM's own pages as the website shows them, photographed with a sample wedding (assets/app/README.md says how to take
 * one again).
 */
export const APP_PICTURE_NAMES = [
  "hotels",
  "home",
  "functions",
  "functions-phone",
  "compare",
  "compare-phone",
  "design",
  "reply",
  "budget",
  "budget-phone",
] as const;

export type AppPictureName = (typeof APP_PICTURE_NAMES)[number];

interface AppPicture {
  readonly file: StaticImageData;
  /** What it shows, for a screen reader. */
  readonly label: string;
}

export const APP_PICTURES: Readonly<Record<AppPictureName, AppPicture>> = {
  hotels: {
    file: hotels,
    label: "AMPMverse on a laptop: four hotels with the date each rate was checked",
  },
  home: {
    file: home,
    label: "AMPMverse on a phone: a couple’s wedding, and what waits for their yes",
  },
  functions: {
    file: functions,
    label:
      "The functions of a sample wedding, each with its day, its hours, its venue and its guests",
  },
  "functions-phone": {
    file: functionsPhone,
    label: "The functions of a sample wedding on a phone, day by day",
  },
  compare: {
    file: compare,
    label: "Two hotels side by side, with a tick on the better of each line",
  },
  "compare-phone": {
    file: comparePhone,
    label: "Two hotels compared on a phone, and what each has over the other",
  },
  design: { file: design, label: "A sangeet design on a phone, waiting for the family’s answer" },
  reply: { file: reply, label: "A guest’s own page on a phone, asking who is coming to what" },
  budget: { file: budget, label: "A sample budget drawn as rooms: a bigger room is more money" },
  "budget-phone": { file: budgetPhone, label: "A sample budget on a phone" },
};
