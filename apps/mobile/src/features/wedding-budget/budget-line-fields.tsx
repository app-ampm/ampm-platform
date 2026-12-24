import { Input, InternalPanel, Select } from "@ampm/ui";

import { BUDGET_LINE_LABELS as LABELS, SIDE_OPTIONS } from "./budget-line-form";
import type { BudgetLineForm } from "./use-budget-line-form";

const TEXT_MAX = 255;
const NOTES_MAX = 10_000;
/** From here a list of choices has a search box. */
const LONG_LIST = 8;

interface FieldsProps {
  readonly form: BudgetLineForm;
  /** The family is deciding on it, so what they were asked about stands. */
  readonly isLocked: boolean;
}

/** What it is sorted under, and which function it is for. */
function SortFields({ form, isLocked }: FieldsProps) {
  const { draft, patch, errors, categories, functions } = form;
  return (
    <>
      <Select
        label={LABELS.categoryId}
        required
        value={draft.categoryId === "" ? null : draft.categoryId}
        options={categories}
        onChange={(categoryId) => patch({ categoryId })}
        placeholder="Choose one"
        searchable={categories.length > LONG_LIST}
        searchLabel="Find a category"
        errorText={errors.categoryId}
        disabled={isLocked}
        testID="budget-category"
      />
      <Select
        label="For"
        value={draft.functionId}
        options={functions}
        onChange={(functionId) => patch({ functionId })}
        searchable={functions.length > LONG_LIST}
        searchLabel="Find a function"
        disabled={isLocked}
        testID="budget-function"
      />
    </>
  );
}

/** What it is, what it is sorted under, and which function it is for. */
export function WhatFields({ form, isLocked }: FieldsProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. Mandap flowers"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        helpText="The family reads it under this name"
        errorText={errors.title}
        maxLength={TEXT_MAX}
        disabled={isLocked}
        ref={fieldRef("title")}
        testID="budget-title"
      />
      <SortFields form={form} isLocked={isLocked} />
    </>
  );
}

/** What it is planned to cost the family, and what they read about it. */
export function AmountFields({ form, isLocked }: FieldsProps) {
  const { draft, patch, errors, fieldRef, isBound } = form;
  return (
    <>
      <Input
        label={LABELS.planned}
        prefix="₹"
        placeholder="e.g. 250000"
        value={draft.planned}
        onChangeText={(planned) => patch({ planned })}
        keyboardType="decimal-pad"
        helpText={
          isBound
            ? "Settled: a signed contract pays for it"
            : "In rupees: what it will cost the family. It can wait"
        }
        errorText={errors.planned}
        disabled={isLocked || isBound}
        ref={fieldRef("planned")}
        testID="budget-planned-amount"
      />
      <Input
        label="What the family reads about it"
        placeholder="e.g. Marigold and jasmine for the mandap and the aisle"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        multiline
        maxLength={NOTES_MAX}
        disabled={isLocked}
        testID="budget-description"
      />
    </>
  );
}

/** Who it is bought from, which stands while it is on a contract with them. */
function SideField({ form }: Pick<FieldsProps, "form">) {
  const { draft, patch, rights, isOnContract } = form;
  if (!rights.canChooseSide) return null;
  return (
    <Select
      label="Bought from"
      value={draft.side}
      options={SIDE_OPTIONS}
      onChange={(side) => patch({ side })}
      helpText={
        isOnContract
          ? "It’s on a contract with them. Take it off that one first to change this"
          : "Whose team works on it: hotels or vendors"
      }
      disabled={isOnContract}
      testID="budget-side"
    />
  );
}

/** What only the team reads: who it is bought from, what it costs, and notes. */
export function InternalFields({ form }: Pick<FieldsProps, "form">) {
  const { draft, patch, errors, rights, fieldRef } = form;
  return (
    <InternalPanel>
      <SideField form={form} />
      {rights.canEditCost ? (
        <Input
          label={LABELS.cost}
          prefix="₹"
          placeholder="e.g. 200000"
          value={draft.cost}
          onChangeText={(cost) => patch({ cost })}
          keyboardType="decimal-pad"
          helpText="In rupees: what AMPM pays for it"
          errorText={errors.cost}
          ref={fieldRef("cost")}
          testID="budget-cost"
        />
      ) : null}
      <Input
        label="Notes"
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        multiline
        maxLength={NOTES_MAX}
        testID="budget-notes"
      />
    </InternalPanel>
  );
}
