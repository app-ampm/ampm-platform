import { useWeddingFunctions } from "@ampm/api-client";
import type { TaskDetail } from "@ampm/core";
import { DateInput, Grid, Input, Select, TimeInput } from "@ampm/ui";

import {
  functionOptions,
  peopleOptions,
  PRIORITY_OPTIONS,
  TASK_FIELD_LABELS as LABELS,
  weddingOf,
  weddingOptions,
  withWedding,
} from "./task-form";
import type { TaskForm } from "./use-task-form";

const TITLE_MAX = 255;
const TEXT_MAX = 10_000;
/** A list longer than this is quicker to search than to read. */
const SEARCH_FROM = 8;
/** One under the other on a phone: half of it is too narrow for a whole date. */
const TWO = { base: 1, md: 2, lg: 2 } as const;

export interface TaskFieldsProps {
  readonly form: TaskForm;
  readonly task: TaskDetail | null;
}

/** Which wedding a new task is for; one that is given out stays on its own. */
function WeddingField({ form: { draft, patch, errors, options } }: Pick<TaskFieldsProps, "form">) {
  const weddings = weddingOptions(options);
  return (
    <Select
      label={LABELS.projectId}
      required
      value={draft.projectId === "" ? null : draft.projectId}
      options={weddings}
      onChange={(projectId) => patch(withWedding(draft, projectId))}
      placeholder="Choose one"
      searchable={weddings.length > SEARCH_FROM}
      searchLabel="Find a wedding"
      errorText={errors.projectId}
      testID="task-wedding"
    />
  );
}

/** Which of the wedding's functions it is for; nothing for a task that is on none, or a wedding with none. */
function FunctionField({ form, task }: TaskFieldsProps) {
  const { draft, patch, errors } = form;
  const projectId = weddingOf(draft);
  const functions = useWeddingFunctions(projectId ?? "", { enabled: projectId !== null });
  const going = (functions.data?.items ?? []).filter(({ status }) => status !== "cancelled");
  const options = functionOptions(going, task?.function);
  if (projectId === null || options.length === 1) return null;
  return (
    <Select
      label={LABELS.functionId}
      value={draft.functionId}
      options={options}
      onChange={(functionId) => patch({ functionId })}
      errorText={errors.functionId}
      testID="task-function"
    />
  );
}

/** What it is, and what it is for. */
export function WhatFields({ form, task }: TaskFieldsProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. Confirm the henna artist"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="task-title"
      />
      {task ? null : <WeddingField form={form} />}
      <FunctionField form={form} task={task} />
    </>
  );
}

/** Who does it: people who can open it, once it is known which wedding it is for. */
export function WhoField({ form, task }: TaskFieldsProps) {
  const { draft, patch, errors, options } = form;
  const people = peopleOptions(options, draft, task?.owner);
  const isWaiting = draft.projectId === "";
  return (
    <Select
      label={LABELS.ownerId}
      required
      value={draft.ownerId === "" ? null : draft.ownerId}
      options={people}
      onChange={(ownerId) => patch({ ownerId })}
      placeholder="Choose someone"
      disabled={isWaiting}
      helpText={isWaiting ? "Choose the wedding first" : undefined}
      searchable={people.length > SEARCH_FROM}
      searchLabel="Find someone"
      errorText={errors.ownerId}
      testID="task-owner"
    />
  );
}

/** By when, and how pressing it is. */
export function WhenFields({ form }: Pick<TaskFieldsProps, "form">) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Grid columns={TWO} gap={4}>
        <DateInput
          label={LABELS.day}
          value={draft.day}
          onChange={(day) => patch({ day })}
          errorText={errors.day}
          ref={fieldRef("day")}
          testID="task-day"
        />
        <TimeInput
          label={LABELS.time}
          value={draft.time}
          onChange={(time) => patch({ time })}
          errorText={errors.time}
          ref={fieldRef("time")}
          testID="task-time"
        />
      </Grid>
      <Select
        label="How urgent"
        value={draft.priority}
        options={PRIORITY_OPTIONS}
        onChange={(priority) => patch({ priority })}
        testID="task-priority"
      />
    </>
  );
}

/** What whoever does it should know. */
export function AboutField({ form: { draft, patch } }: Pick<TaskFieldsProps, "form">) {
  return (
    <Input
      label="More about it"
      value={draft.description}
      onChangeText={(description) => patch({ description })}
      helpText="Only the team reads it"
      multiline
      maxLength={TEXT_MAX}
      testID="task-description"
    />
  );
}
