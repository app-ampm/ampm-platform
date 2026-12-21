import type { RuleWords } from "./rules.words";
import { aDay, count, days, formMode, megabytes, text } from "./rules.values";

/*
 * The rules of the form hotels fill in (D-188, D-197), in the page's words.
 */

const FORM_POLICY = "hotel_form.policy";
const FORM_LIMITS = "hotel_form.upload_limits";

export const FORM_RULES: readonly RuleWords[] = [
  {
    group: "form",
    setting: FORM_POLICY,
    path: "mode",
    name: "Hotels can fill in the form",
    show: formMode,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "linkValidityDays",
    name: "A link works for",
    show: days,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "maxExtensionDays",
    name: "You can make it longer by",
    show: days,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "statusOnlyDays",
    name: "A used form can be looked at for",
    note: "It shows only where things stand",
    show: days,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "maxPeople",
    name: "People on one form",
    show: count("person", "people"),
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "replyTo",
    name: "Hotels write back to",
    show: text,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "helpContact",
    name: "Hotels ask for help from",
    show: text,
  },
  {
    group: "form",
    setting: FORM_POLICY,
    path: "smsDailyCap",
    name: "Codes by text message",
    note: "For all hotels together",
    show: aDay,
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "photosPerRequest",
    name: "Photos on one form",
    show: count("photo", "photos"),
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "documentsPerRequest",
    name: "Files on one form",
    show: count("file", "files"),
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "bytesPerRequest",
    name: "Size of everything on one form",
    show: megabytes,
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "bytesPerPerson",
    name: "Size from one person",
    show: megabytes,
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "removalsPerDay",
    name: "Files taken off or changed",
    show: aDay,
  },
  {
    group: "form",
    setting: FORM_LIMITS,
    path: "registrationMinutes",
    name: "A file has to arrive within",
    show: count("minute", "minutes"),
  },
];
