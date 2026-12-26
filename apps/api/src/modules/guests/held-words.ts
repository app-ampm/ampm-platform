import type {
  AttendanceStatus,
  DietaryPreference,
  GuestSide,
  GuestSource,
  HouseholdLanguage,
  ReplyChannel,
} from "../../generated/prisma/client.js";

/* How the file a guest is given says what AMPM holds of them (AC-27.2, D-394). */

export const FOODS: Readonly<Record<DietaryPreference, string>> = {
  veg: "Veg",
  non_veg: "Non-veg",
  jain: "Jain",
  vegan: "Vegan",
  eggetarian: "Eggetarian",
  other: "Something else",
};

export const SIDES: Readonly<Record<GuestSide, string>> = {
  bride: "The bride’s side",
  groom: "The groom’s side",
  both: "Both sides",
  other: "Neither side",
};

export const LANGUAGES: Readonly<Record<HouseholdLanguage, string>> = {
  en: "English",
  hi: "Hindi",
};

export const CAME_FROM: Readonly<Record<GuestSource, string>> = {
  client_list: "The family gave us your name",
  ampm_entry: "Our team wrote your name down",
  self_added: "A guest of your household added you",
  import: "The family gave us your name in a file",
};

export const ANSWERS: Readonly<Record<AttendanceStatus, string>> = {
  attending: "Coming",
  not_attending: "Can’t come",
  tentative: "Maybe",
  no_response: "Not answered",
};

export const REPLIED: Readonly<Record<ReplyChannel, string>> = {
  web: "Your household replied from its link",
  phone: "Your household told us by phone",
  whatsapp: "Your household told us on WhatsApp",
  email: "Your household told us by email",
  in_person: "Your household told us in person",
};
