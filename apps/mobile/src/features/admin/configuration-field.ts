/* What one field of the configuration editor is; the fields of each setting are in `configuration.fields.ts`. */

/** How one field of a configuration value is edited. */
export type ConfigEditFieldKind = "int" | "boolean" | "enumSet" | "flagMap" | "choice" | "text";

/** One editable field of a configuration value. */
export interface ConfigEditField {
  /** The value property this field sets; for a flag map, the value is the record itself. */
  readonly path: string;
  readonly label: string;
  readonly kind: ConfigEditFieldKind;
  /** For `int`: the smallest value the schema allows. */
  readonly min?: number;
  /** For `int`: the largest value the schema allows. */
  readonly max?: number;
  /** For `enumSet` and `choice`: the options to choose from. For `flagMap`: the switches always there. */
  readonly options?: readonly string[];
  /** For `choice` and `flagMap`: a line under each option saying what it does. */
  readonly optionHelp?: Readonly<Record<string, string>>;
  /** For `text`: the longest text the schema allows; a blank text is saved as none. */
  readonly maxLength?: number;
  /** For `text`: the keyboard to offer. */
  readonly keyboard?: "email";
  /** For `text`: what the field says when the schema refuses the text (a malformed address). */
  readonly invalid?: string;
  readonly help?: string;
}
