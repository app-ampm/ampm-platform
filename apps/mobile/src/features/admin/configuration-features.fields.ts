import {
  GUESTS_FEATURE,
  TEAM_LOOK_FEATURE,
  TEAM_LOOK_TRIAL,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
} from "@ampm/core";

import type { ConfigEditField } from "./configuration-field";

const FLAG_MAP_PATH = "flags";

/** The parts of AMPM a Super Admin switches on, in the order AMPM comes to them (`feature.flags`). */
export const FEATURE_FLAGS: readonly ConfigEditField[] = [
  {
    path: FLAG_MAP_PATH,
    label: "Parts of AMPM",
    kind: "flagMap",
    options: [
      WEDDINGS_FEATURE,
      GUESTS_FEATURE,
      WEDDING_DAY_FEATURE,
      TEAM_LOOK_TRIAL,
      TEAM_LOOK_FEATURE,
    ],
    optionHelp: {
      [WEDDINGS_FEATURE]: "Plan weddings in AMPM. Each family gets pages of its own.",
      [GUESTS_FEATURE]: "Needs Weddings on too. We are still building it.",
      [WEDDING_DAY_FEATURE]: "Needs Weddings on too. We are still building it.",
      [TEAM_LOOK_TRIAL]: "Try it first. Nobody else sees it.",
      [TEAM_LOOK_FEATURE]: "Clients see no change.",
    },
    help: "One that isn’t here is off.",
  },
];
