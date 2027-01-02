import { useId } from "react";
import {
  asksIdentityCountry,
  asksIdentityExpiry,
  identityDocumentKind,
  RSVP_NOTICES,
} from "@ampm/core";
import { cn, fieldLabelStyles, fieldHelpStyles, textStyles } from "@ampm/ui/styles";
import {
  CheckboxField,
  ChoiceSegments,
  FieldMessage,
  FileChooser,
  SelectField,
  SiteIcon,
  TextField,
} from "@ampm/web-forms";

import { NoticeDisclosure } from "@/components/form/notice-disclosure";

import { IDENTITY_KIND } from "./identity";
import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpLanguage } from "./rsvp-language";
import type { SendingIdentity } from "./use-identity-form";

const ID = "rsvp-identity";
const ACCEPT = "image/jpeg,image/png,application/pdf";
const NAME_MAX = 60;

export type IdentityFieldsProps = Pick<SendingIdentity, "draft" | "errorOf" | "set">;

/** Whose it is, where more than one is still to come. */
export function WhoseField({
  due,
  draft,
  errorOf,
  set,
}: IdentityFieldsProps & Pick<SendingIdentity, "due">) {
  const { identity } = useRsvpCopy();
  const [only, ...others] = due;
  if (only === undefined) return null;
  if (others.length === 0)
    return (
      <h2 className={cn(textStyles({ variant: "heading" }), "break-words text-3xl")}>
        {only.name}
      </h2>
    );
  return (
    <SelectField
      id={`${ID}-whose`}
      label={identity.whose}
      placeholder={identity.choose}
      options={due.map(({ id: value, name: label }) => ({ value, label }))}
      value={draft.guestId}
      onChange={({ target }) => set({ guestId: target.value })}
      error={errorOf("guestId")}
      required
    />
  );
}

/** What it is, and that an Aadhaar card is not taken (GP-41). */
export function KindFields({ draft, errorOf, set }: IdentityFieldsProps) {
  const { identity } = useRsvpCopy();
  return (
    <>
      <ChoiceSegments
        name={IDENTITY_KIND}
        legend={identity.kind}
        look="outline"
        options={identityDocumentKind.options.map((value) => ({
          value,
          label: identity.kinds[value],
        }))}
        value={draft.kind}
        onChange={({ target }) => set({ kind: identityDocumentKind.parse(target.value) })}
        error={errorOf("kind")}
        required
      />
      <p className="flex items-start gap-2.5">
        <SiteIcon name="alert-circle" className="mt-0.5 size-4.5 text-accent" />
        <span className={cn(textStyles({ variant: "subheading" }), "text-md")}>
          {identity.noAadhaar}
        </span>
      </p>
      {draft.kind === "other" ? (
        <TextField
          id={`${ID}-other`}
          label={identity.otherName}
          maxLength={NAME_MAX}
          value={draft.otherName}
          onChange={({ target }) => set({ otherName: target.value })}
          error={errorOf("otherName")}
          required
        />
      ) : null}
    </>
  );
}

/** Until when it is good and where it is from, as far as its kind has them. */
function OriginFields({ draft, errorOf, set }: IdentityFieldsProps) {
  const { identity } = useRsvpCopy();
  return (
    <>
      {asksIdentityExpiry(draft.kind) ? (
        <TextField
          id={`${ID}-expires`}
          type="date"
          hint={identity.chooseDay}
          label={identity.expires}
          optionalText={identity.optional}
          value={draft.expiresOn}
          onChange={({ target }) => set({ expiresOn: target.value })}
          error={errorOf("expiresOn")}
        />
      ) : null}
      {asksIdentityCountry(draft.kind) ? (
        <TextField
          id={`${ID}-country`}
          label={identity.country}
          optionalText={identity.optional}
          maxLength={NAME_MAX}
          autoComplete="off"
          value={draft.issuingCountry}
          onChange={({ target }) => set({ issuingCountry: target.value })}
          error={errorOf("issuingCountry")}
          className="md:col-span-2"
        />
      ) : null}
    </>
  );
}

/** The last of its number, and until when and where it is good. */
export function NumberFields(props: IdentityFieldsProps) {
  const { draft, errorOf, set } = props;
  const { identity } = useRsvpCopy();
  return (
    <div className="grid items-start gap-5 md:grid-cols-2 md:gap-x-3.5">
      <TextField
        id={`${ID}-reference`}
        label={identity.reference}
        help={identity.referenceHelp}
        maxLength={4}
        autoCapitalize="characters"
        autoComplete="off"
        value={draft.reference}
        onChange={({ target }) => set({ reference: target.value })}
        error={errorOf("reference")}
        required
      />
      <OriginFields {...props} />
    </div>
  );
}

/** Its picture: chosen from the phone, or taken there and then. */
export function PictureField({ draft, errorOf, set }: IdentityFieldsProps) {
  const { identity } = useRsvpCopy();
  const legend = useId();
  const id = `${ID}-file`;
  const error = errorOf("file");
  return (
    <div
      role="group"
      aria-labelledby={legend}
      className="flex flex-col gap-2.5 rounded-lg border border-dashed border-brand p-4 md:p-5"
    >
      <p id={legend} className={fieldLabelStyles}>
        {identity.file}
      </p>
      <p id={`${id}-help`} className={fieldHelpStyles}>
        {identity.fileHelp}
      </p>
      <p
        aria-live="polite"
        className={cn(textStyles({ tone: "primary" }), "break-words empty:hidden")}
      >
        {draft.file ? identity.chosen(draft.file.name) : null}
      </p>
      <FileChooser
        id={id}
        text={draft.file ? identity.changeFile : identity.chooseFile}
        accept={ACCEPT}
        icon="camera"
        isWide
        describedBy={error ? `${id}-help ${id}-error` : `${id}-help`}
        isInvalid={error !== undefined}
        onChoose={([file = null]) => set({ file })}
      />
      <FieldMessage id={id} error={error} />
    </div>
  );
}

/** That whoever it belongs to agrees (AC-27.1), with the notice beside it. */
export function ConsentField({
  person,
  draft,
  errorOf,
  set,
}: IdentityFieldsProps & Pick<SendingIdentity, "person">) {
  const { identity, welcome } = useRsvpCopy();
  const { language } = useRsvpLanguage();
  return (
    <div className="flex flex-col gap-1 border-t border-subtle pt-3">
      <CheckboxField
        id={`${ID}-consent`}
        label={identity.consent(person?.name ?? null)}
        checked={draft.hasConsent}
        onChange={({ target }) => set({ hasConsent: target.checked })}
        error={errorOf("hasConsent")}
        required
      />
      <NoticeDisclosure
        look="quiet"
        summary={welcome.notice}
        parts={RSVP_NOTICES[language].parts}
      />
    </div>
  );
}
