import type { WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import { DateInput, Input, Select } from "@ampm/ui";

import {
  FUNCTION_FIELD_LABELS as LABELS,
  kindsOf,
  roomFor,
  venueOptions,
  withKind,
  type FunctionDraft,
} from "./function-form";
import { outsideWords } from "./functions.format";
import { TimesFields } from "./times-fields";
import type { FunctionForm } from "./use-function-form";

const TEXT_MAX = 255;
const NOTES_MAX = 10_000;

interface FieldsProps {
  readonly form: FunctionForm;
  readonly fn: WeddingFunction | null;
}

/** What it is, and what it is called. */
export function WhatFields({ form: { draft, patch, errors, options, fieldRef }, fn }: FieldsProps) {
  const kinds = kindsOf(options, fn);
  return (
    <>
      <Select
        label={LABELS.typeId}
        required
        value={draft.typeId === "" ? null : draft.typeId}
        options={kinds.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(typeId) => patch(withKind(draft, typeId, kinds))}
        placeholder="Choose one"
        errorText={errors.typeId}
        testID="function-type"
      />
      <Input
        label={LABELS.name}
        required
        placeholder="e.g. Sangeet"
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        helpText="The family sees it under this name"
        errorText={errors.name}
        maxLength={TEXT_MAX}
        autoCapitalize="words"
        ref={fieldRef("name")}
        testID="function-name"
      />
    </>
  );
}

export interface WhenFieldsProps {
  readonly form: FunctionForm;
  readonly wedding: Pick<WeddingProjectStaffView, "dateFrom" | "dateTo" | "datesTentative">;
}

/** Its day, one of the wedding's once those are settled, and its times. */
export function WhenFields({
  form: { draft, patch, errors, fieldRef },
  wedding: { dateFrom, dateTo, datesTentative },
}: WhenFieldsProps) {
  return (
    <>
      <DateInput
        label={LABELS.day}
        required
        value={draft.day}
        onChange={(day) => patch({ day })}
        earliest={datesTentative ? undefined : dateFrom}
        latest={datesTentative ? undefined : dateTo}
        opensAt={dateFrom}
        helpText={outsideWords(draft.day, { dateFrom, dateTo })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID="function-day"
      />
      <TimesFields
        times={draft}
        onChange={patch}
        errors={errors}
        fieldRef={fieldRef}
        testID="function"
      />
    </>
  );
}

/** Where it is held and for how many, with what the venue holds beside them. */
export function WhereFields({
  form: { draft, patch, errors, options, fieldRef },
  fn,
}: FieldsProps) {
  const venues = venueOptions(options, fn);
  const hasNone = options !== undefined && venues.length === 1;
  return (
    <>
      <Select
        label={LABELS.venue}
        value={draft.venue}
        options={venues}
        onChange={(venue) => patch({ venue })}
        searchable={venues.length > 8}
        searchLabel="Find a venue"
        helpText={
          hasNone ? "This wedding’s hotels and other venues are added on its Hotels tab" : undefined
        }
        errorText={errors.venue}
        testID="function-venue"
      />
      <Input
        label={LABELS.guests}
        placeholder="e.g. 250"
        value={draft.guests}
        onChangeText={(guests) => patch({ guests })}
        keyboardType="number-pad"
        helpText={roomFor(draft, options) ?? "About how many"}
        errorText={errors.guests}
        ref={fieldRef("guests")}
        testID="function-guests"
      />
    </>
  );
}

export interface FunctionLookFieldsProps {
  readonly draft: Pick<FunctionDraft, "theme" | "dressCode">;
  readonly patch: (next: Partial<Pick<FunctionDraft, "theme" | "dressCode">>) => void;
}

/** How it looks: what Creative may change of it. */
export function FunctionLookFields({ draft, patch }: FunctionLookFieldsProps) {
  return (
    <>
      <Input
        label="Theme"
        placeholder="e.g. Marigold afternoon"
        value={draft.theme}
        onChangeText={(theme) => patch({ theme })}
        maxLength={TEXT_MAX}
        testID="function-theme"
      />
      <Input
        label="Dress code"
        placeholder="e.g. Festive, no black"
        value={draft.dressCode}
        onChangeText={(dressCode) => patch({ dressCode })}
        maxLength={TEXT_MAX}
        testID="function-dress-code"
      />
    </>
  );
}

export interface LogisticsFieldProps {
  readonly value: string;
  readonly onChange: (logistics: string) => void;
}

/** How it is run: what Hospitality may change of it. */
export function LogisticsField({ value, onChange }: LogisticsFieldProps) {
  return (
    <Input
      label="Logistics"
      value={value}
      onChangeText={onChange}
      helpText="Parking, power, the way in for the band. Only the team sees this"
      multiline
      maxLength={NOTES_MAX}
      testID="function-logistics"
    />
  );
}

/** What only the team reads: how it is run, and anything else about it. */
export function FunctionNoteFields({ form: { draft, patch } }: Pick<FieldsProps, "form">) {
  return (
    <>
      <LogisticsField value={draft.logistics} onChange={(logistics) => patch({ logistics })} />
      <Input
        label="Notes"
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        helpText="Only the team sees this"
        multiline
        maxLength={NOTES_MAX}
        testID="function-notes"
      />
    </>
  );
}
