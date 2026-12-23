import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { DESIGN_FIELD_LABELS as LABELS } from "./design-form";
import { CATEGORY_OPTIONS } from "./designs.format";
import { useDesignForm, type DesignForm, type DesignFormTarget } from "./use-design-form";

const TITLE_MAX = 255;
const BRIEF_MAX = 10_000;

/** What it is called, what it is, and what it is for. */
function WhatFields({ form }: { readonly form: DesignForm }) {
  const { draft, patch, choices, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={LABELS.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        placeholder="e.g. Sangeet décor"
        helpText="The family sees it under this name"
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="design-title"
      />
      <Select
        label="What it is"
        value={draft.category}
        options={CATEGORY_OPTIONS}
        onChange={(category) => patch({ category })}
        testID="design-category"
      />
      <Select
        label="What for"
        value={draft.functionId}
        options={choices.functions}
        onChange={(functionId) => patch({ functionId })}
        testID="design-function"
      />
    </>
  );
}

/** What AMPM wants of it, and whose it is. */
function WorkFields({ form }: { readonly form: DesignForm }) {
  const { draft, patch, choices, errors } = form;
  const couldNotRead = "We couldn’t read who is on the team. Close this and try again.";
  return (
    <>
      <Input
        label="The brief"
        multiline
        value={draft.brief}
        onChangeText={(brief) => patch({ brief })}
        placeholder="e.g. An ivory canopy, marigolds, and room for forty to dance"
        maxLength={BRIEF_MAX}
        helpText="Only the team reads this"
        testID="design-brief"
      />
      <Select
        label={LABELS.ownerUserId}
        required
        value={draft.ownerUserId === "" ? null : draft.ownerUserId}
        options={choices.people}
        onChange={(ownerUserId) => patch({ ownerUserId })}
        placeholder={choices.isReadingPeople ? "Reading the team…" : "Choose somebody"}
        errorText={errors.ownerUserId ?? (choices.peopleError ? couldNotRead : undefined)}
        testID="design-owner"
      />
    </>
  );
}

/**
 * Add a design to a wedding, or change what one is (TW-40): its name, what it is of and for, the brief, and who works
 * on it, who is told. Its pictures and its words come with its versions, on its own page.
 *
 *   <DesignSheet wedding={wedding} design={null} isOpen={isAdding} onClose={close} />
 */
export function DesignSheet(props: DesignFormTarget) {
  const { design, isOpen, onClose } = props;
  const form = useDesignForm(props);
  const title = useLast(isOpen ? (design?.title ?? "Add a design") : null);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={title ?? "Add a design"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="design-submit">
          {design ? "Save" : "Add the design"}
        </Button>
      }
      testID="design-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} />
        <WorkFields form={form} />
      </Stack>
    </Sheet>
  );
}
