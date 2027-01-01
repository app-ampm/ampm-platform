/**
 * @ampm/web-forms: the public website's plain-HTML form fields (D-175), shared by the contact form and
 * the hotel information form. Presentational DOM controls styled with the kit's recipes from
 * `@ampm/ui/styles`: no fetching, no upload logic, no validation of their own. The forms keep their
 * state in `useState`, check it with pure `*.form` helpers and the Zod schemas from `@ampm/core`, and
 * pass each field its value, its change handler and its error. Every word is a prop.
 *
 *   import { CheckboxField, CodeField, MobileField, PhoneField, SelectField, TextField } from "@ampm/web-forms";
 *
 *   <TextField id="fullName" label="Your name" value={fields.fullName} onChange={…} required
 *     autoComplete="name" error={errors.fullName} />
 *   <MobileField id="mobile" label="Mobile number" value={fields.mobile} onChange={…} required />
 *   <PhoneField id="phone" label="Mobile number" value={phone} country={country} countries={DIAL_CODES} … />
 *   <CodeField id="code" label="Your 6-digit code" value={code} onChange={setCode} />
 *
 * The hotel information form adds (D-190 §5): a number with its unit (NumberUnitField), a choice that can
 * be cleared back to unanswered (ChoiceSegments' `clearLabel`) or say what each answer means (its
 * `description`), repeatable rows each in a fieldset with its legend (RepeatableFieldsets) and a chip group
 * with Other (ChipGroupField), and fields made read-only together (ReadOnlyFields), their text still
 * selectable. Slice 9 adds upload fields (D-197): FileSlotField with its files (FileItem: a chip per
 * state, a bar while sending, a refusal's reason, a photo's picture and caption) and FileChooser, the
 * pill that opens the browser's file picker. `SiteIcon` draws the kit's outline icons on the DOM, for the
 * fields and the rest of the website.
 */
export { CheckboxField } from "./checkbox-field";
export type { CheckboxFieldProps } from "./checkbox-field";
export { ChipGroupField } from "./chip-group-field";
export type { ChipGroupFieldProps, ChipGroupOther } from "./chip-group-field";
export { ChoiceSegments } from "./choice-segments";
export { ClearButton, type ClearButtonProps } from "./clear-button";
export type { ChoiceOption, ChoiceSegmentsProps } from "./choice-segments";
export type { ChoiceLook } from "./choice-segments.styles";
export { CodeField } from "./code-field";
export type { CodeFieldProps } from "./code-field";
export { CODE_LENGTH, codeDigits, codeInputHandler } from "./code-field.value";
export { DayInput } from "./day-input";
export type { DayInputProps, DayInputType } from "./day-input";
export { downscaledPhoto, downscaledSize, PHOTO_LONG_SIDE_PX } from "./downscaled-photo";
export { FileChooser } from "./file-chooser";
export type { FileChooserProps } from "./file-chooser";
export { FileItem } from "./file-item";
export type { FileItemAction, FileItemCaption, FileItemState, FileItemView } from "./file-item";
export { FileSlotField } from "./file-slot-field";
export type { FileSlotFieldProps } from "./file-slot-field";
export { FieldMessage, fieldAria } from "./field-message";
export type { FieldMessageOptions } from "./field-message";
export { FieldShell } from "./field-shell";
export type { FieldShellProps } from "./field-shell";
export { LineFields, useFieldFrame } from "./line-fields";
export type { FieldFrame } from "./line-fields";
export { MOBILE_PREFIX, MobileField } from "./mobile-field";
export type { MobileFieldProps } from "./mobile-field";
export { NumberUnitField, unitSelectId } from "./number-unit-field";
export type { NumberUnitFieldProps } from "./number-unit-field";
export { hiddenNativeInputStyles, peerFocusRingStyles } from "./peer-focus.styles";
export { PhoneField, phoneCountryId } from "./phone-field";
export type { PhoneCountry, PhoneFieldProps } from "./phone-field";
export { ReadOnlyFields, useIsReadOnly } from "./read-only";
export { RepeatableFieldsets, focusTargetAfter, rowFieldsetId } from "./repeatable-fieldsets";
export type { FocusTarget, RepeatableFieldsetsProps, RepeatableRow } from "./repeatable-fieldsets";
export { SelectField } from "./select-field";
export type { SelectFieldProps, SelectOption } from "./select-field";
export { SiteIcon } from "./site-icon";
export type { SiteIconName, SiteIconProps } from "./site-icon";
export { TextAreaField } from "./text-area-field";
export type { TextAreaFieldProps } from "./text-area-field";
export { TextField } from "./text-field";
export type { TextFieldProps } from "./text-field";
export { useFocusFirstError } from "./use-focus-first-error";
