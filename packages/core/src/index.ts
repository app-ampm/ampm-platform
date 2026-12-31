/*
 * @ampm/core: pure TypeScript shared by the apps and the API; no React, no I/O (code.md).
 */

export {
  clientAmount,
  formatAmount,
  formatLongAmount,
  formatShortAmount,
  internalAmount,
} from "./money";
export type { ClientAmount, Currency, InternalAmount } from "./money";
export {
  isIsoDate,
  isoDateTimeFromDate,
  moneyFromRupees,
  rupeesFromMinor,
  rupeesToMinor,
} from "./forms";
export {
  RATE_ITEM_TYPES,
  billingTypeLabel,
  entitlementModuleLabel,
  planTypeLabel,
  rateItemTypeLabel,
  ratePercentLabel,
} from "./labels";
export { WEDDINGS_FEATURE } from "./features";
export { GUESTS_FEATURE, isGuestListOn } from "./guests-feature";
export { WEDDING_DAY_FEATURE, isWeddingDayOn } from "./wedding-day-feature";
export * from "./wedding-day";
export { GUEST_MESSAGE_HOURS, isQuietTime, nextMessageTime } from "./message-hours";
export { COUPLE_PERSON_NAME_MAX, coupleSubtitle, coupleTitle } from "./couple";
export type { CoupleNames } from "./couple";
export { scrubText } from "./scrub-text";
export {
  INDIA_POSTAL_CODE,
  isGoogleMapsUrl,
  MAPS_URL_MAX_LENGTH,
  normalisePostalCode,
  postalCodeProblem,
} from "./hotel-location";
export {
  areaWrite,
  hasAtMostDecimals,
  SQM_PER_SQFT_DENOMINATOR,
  SQM_PER_SQFT_NUMERATOR,
  sqmFromSqft,
} from "./hotel-units";
export type { AreaWrite, HotelAreaPair } from "./hotel-units";
export {
  areaText,
  figureText,
  roomUnitsText,
  venueDimensionsText,
  venueLayoutsText,
} from "./hotel-row-text";
export { mostVenueGuests } from "./venue-guests";
export { TEAM_LOOK_FEATURE, TEAM_LOOK_TRIAL } from "./team-look";
export { HOTEL_PHONE_REFUSAL, normaliseHotelPhone } from "./hotel-phone";
export { GSTIN_REFUSAL, normaliseGstin } from "./gstin";
export { INSTAGRAM_REFUSAL, normaliseInstagramHandle } from "./instagram";
export { isVendorWordStale, vendorDayWarnings, vendorOverDays } from "./vendor-days";
export type { VendorDays } from "./vendor-days";
export { compareMenus } from "./menu-changes";
export type { ComparedCourse, ComparedDish, ComparedMenu, DishChange } from "./menu-changes";
export { eating, platesSince } from "./plate-changes";
export * from "./room-nights";
export * from "./room-cover";
export * from "./guest-travel";
export type { PlateChange } from "./plate-changes";
export {
  unconfirmedWorks,
  vendorsToRemindOf,
  vendorsUndecided,
  vendorWorkKey,
} from "./vendor-works";
export type { UnconfirmedOption, VendorAsked, VendorStanding, VendorWork } from "./vendor-works";
export { maskPhone } from "./phone-mask";
export { isUnpickedLead, SELF_REACHED_LEAD_STATUSES } from "./unpicked-lead";
export { formatPhone, phoneOf, readTypedPhone, type TypedPhone } from "./phone-number";
export { DIAL_CODES, dialCodeOf, HOME_COUNTRY } from "./dial-codes";
export { canReviewVisit, type VisitStanding } from "./site-visit";
// HotelChangeSet (D-178, D-181): the normalisers, the field compare and the row matching the imports and
// the form's merge share.
export {
  canonicalFieldsJson,
  fieldChanges,
  normaliseEmail,
  normaliseRowName,
  normaliseUrl,
  normaliseWhitespace,
} from "./hotel-change-set";
export type {
  HotelFieldChangeOptions,
  HotelFieldKind,
  HotelFieldKinds,
  HotelFieldValues,
} from "./hotel-change-set";
// A hotel's web address as a key (D-188 §6): a new-hotel request's proposed-address key and the hints;
// and the hotel form's https-only website (D-190 §2).
export {
  httpsWebsite,
  isHotelWebAddress,
  normaliseWebAddress,
  readHttpsWebsite,
  WEB_ADDRESS_KEY_MAX_LENGTH,
  WEBSITE_MAX_LENGTH,
  webAddressHost,
  type HttpsWebsiteProblem,
  type HttpsWebsiteReading,
} from "./web-address";
// Canonical JSON (D-190 §1): what the hotel form's section and revision hashes are taken of, and its size.
export { canonicalJson, isCanonicalBlank, utf8ByteLength } from "./canonical-json";
export { isCommonPassword } from "./common-password";
export { matchContact, matchRowsByName, similarRows, suggestVenueType } from "./hotel-row-match";
export { catalogueStars, starsLabel } from "./hotel-stars";
export type {
  HotelContactMatch,
  HotelContactMatchKey,
  HotelContactProbe,
  HotelMatchableContact,
  HotelNamedRow,
  HotelRowMatch,
} from "./hotel-row-match";

export {
  addDays,
  addMonths,
  dayInFull,
  dayOfWeek,
  monthInWeeks,
  monthOf,
  monthsAfter,
  monthTitle,
  monthWeeks,
  readDay,
  shortDayOfWeek,
  weekFrom,
  WEEKDAY_NAMES,
} from "./calendar";
export type { CalendarMonth } from "./calendar";
export { BACKUP_KEPT_DAYS } from "./backups";
export {
  clockTime,
  formatDay,
  formatDayRange,
  formatMoment,
  formatShortDay,
  hasDayPassed,
  passedWeddingDate,
  indiaClock,
  indiaDate,
  indiaMidnight,
  indiaMoment,
  indiaDay,
  relativeDay,
  formatShortDayRange,
} from "./dates";
export type { DateFormatOptions, DayReading, WeddingDates } from "./dates";
export { clientRequestTitle } from "./client-request-title";
export { TASK_WHENS, taskWeekEnds, taskWhen, type TaskWhen } from "./task-days";
export * from "./clock-times";
export { capitalised, countWord, listInWords } from "./words";
export { csvCell, csvText } from "./csv";
export { formatCountdown, secondsLeft, spokenCountdown } from "./countdown";

export {
  AppError,
  ERROR_CODES,
  errors,
  isApiFailure,
  isAppError,
  MAX_RETRY_AFTER_SECONDS,
} from "./errors";
export type { ApiEnvelope, ApiFailure, ApiSuccess, ErrorCode, ErrorDetail } from "./errors";
export * from "./api-contract"; // which apps the API still serves (D-462)

export { consoleSink, createLogger, createMemoryLogger, redact } from "./logger";
export type { LogEntry, LogFields, LogLevel, LogSink, Logger, LoggerOptions } from "./logger";

export { parseEnv } from "./env";

export {
  lineMargin,
  marginPercent,
  overPlan,
  overspend,
  sumBudget,
  sumBudgetCosts,
} from "./budget-sums";
export {
  askedLine,
  askedShift,
  costStanding,
  isLargeAsk,
  needsSuperAdmin,
  reaches,
  shiftPercent,
  wholeBudget,
} from "./large-change";
export type { AskedLine, CostedChange, CostStanding, MoneyShift } from "./large-change";
export type {
  BudgetCostSum,
  BudgetSum,
  CostedLine,
  LineMargin,
  PricedLine,
  SpentLine,
} from "./budget-sums";
export * from "./schemas";
export * from "./schemas/upload-refusals"; // why an upload's content is refused, and its message (D-187)

// A hotel form section's saved answers in words (D-190 §5): shared by the public form (HF-06's summary,
// each section's page, HF-07's read-only answers) and the staff review (plan §4.6), with the section
// titles and field copy they read.
export { answerLinesOf } from "./hotel-form/answer-lines";
export type { AnswerGroup, AnswerLine, SectionAnswerLines } from "./hotel-form/answer-lines";
export { capacityText, layoutGuestsText, numberText } from "./hotel-form/answer-format";
export { ANSWERS_COPY, REFRESH_NO_LONGER_OFFERED, SECTION_TITLES } from "./hotel-form/answer-copy";
export {
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_SLOT_NAMES,
  hotelFormSlotTakes,
} from "./hotel-form/file-copy";
export { HOTEL_FORM_SLOT_SECTION, fileLinesOf } from "./hotel-form/file-lines";
export {
  HOTEL_MERGE_COLUMNS,
  HOTEL_MERGE_FIELDS,
  HOTEL_MERGE_NEVER_WRITES,
  TOTAL_EVENT_SPACE,
  type MergeFieldRule,
} from "./hotel-form/merge/merge-fields";
export { fillOurs, withOurs } from "./hotel-form/merge/merge-ours";
export { textFlags } from "./hotel-form/merge/merge-text-flags";
export {
  hotelMergeFieldLabel,
  HOTEL_MERGE_DECISION_LABELS,
  HOTEL_MERGE_FIELD_LABELS,
  HOTEL_MERGE_VERIFY_LABELS,
  MEDIA_PURPOSE_LABELS,
} from "./hotel-form/merge/merge-labels";
export {
  changesChannel,
  contactValue,
  type MergeContactValue,
} from "./hotel-form/merge/merge-contact-items";
export {
  HOTEL_MERGE_WARNING_COPY,
  HOTEL_MERGE_WARNING_LIMITS,
} from "./hotel-form/merge/merge-warnings";
export {
  HOTEL_MERGE_BLOCKER_COPY,
  planMerge,
  seenOf,
  type MergePlan,
  type MergeRowRef,
} from "./hotel-form/merge/merge-plan";
export {
  MERGE_ROOM_COLUMNS,
  MERGE_VENUE_COLUMNS,
  type MergeRowValue,
} from "./hotel-form/merge/merge-row-values";
export { PHOTO_SLOT_PURPOSE } from "./hotel-form/merge/merge-photo-items";
export { HOTEL_MERGE_ROW_BLOCKER_COPY } from "./hotel-form/merge/merge-row-resolve";
export type {
  MergePhotoRow,
  MergePhotoWrite,
  MergeRowWrite,
} from "./hotel-form/merge/merge-row-writes";
export {
  factSheetTitle,
  mergeWrites,
  type MergeContactWrite,
  type MergeFieldChange,
  type MergeFileWrite,
  type MergeWriteSource,
  type MergeWrites,
} from "./hotel-form/merge/merge-writes";
export type {
  MergeCatalogue,
  MergeConfirmation,
  MergeContact,
  MergeFile,
  MergeHash,
  MergeHotel,
  MergeInput,
  MergeRow,
} from "./hotel-form/merge/merge-types";
export {
  BOOKING_FIELDS_COPY,
  COMMON_FIELDS_COPY,
  CONTACT_FIELDS_COPY,
  FACT_SHEET_FIELDS_COPY,
  FOOD_FIELDS_COPY,
  PROPERTY_FIELDS_COPY,
  ROOM_FIELDS_COPY,
  VENUE_FIELDS_COPY,
} from "./hotel-form/field-copy";

export * from "./offline";

export { createI18n, en } from "./i18n";
export type { Locale } from "./i18n";

export {
  isLockedOn,
  isMandatoryEvent,
  NOTIFICATION_TOPICS,
  topicOfEvent,
  topicsFor,
  WHATSAPP_CONSENT_NOTICE,
} from "./notification/topics";
export type { NotificationAudience, NotificationTopic } from "./notification/topics";
export { renderString, renderTemplate } from "./notification/render";
export type {
  ExternalChannel,
  Rendered,
  RenderedContent,
  RenderResult,
} from "./notification/render";
