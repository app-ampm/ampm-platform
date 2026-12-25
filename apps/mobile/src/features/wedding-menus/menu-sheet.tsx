import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { MENU_FIELD_LABELS as LABELS, STYLE_OPTIONS } from "./menu-form";
import { useMenuForm, type MenuForm, type MenuFormTarget } from "./use-menu-form";

const TITLE_MAX = 255;

interface FieldsProps {
  readonly form: MenuForm;
}

/** What it is called, and which function it is for. */
function WhatFields({ form }: FieldsProps) {
  const { draft, patch, choices, errors, fieldRef, isFunctionFixed } = form;
  return (
    <>
      <Input
        label={LABELS.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        placeholder="e.g. Wedding dinner"
        helpText="The family sees it under this name"
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="menu-title"
      />
      <Select
        label={LABELS.functionId}
        required
        value={draft.functionId === "" ? null : draft.functionId}
        options={choices.functions}
        onChange={(functionId) => patch({ functionId })}
        placeholder="Choose a function"
        disabled={isFunctionFixed}
        helpText={
          isFunctionFixed
            ? "The family was shown it for this one, so another function needs a menu of its own"
            : undefined
        }
        errorText={errors.functionId}
        ref={fieldRef("functionId")}
        testID="menu-function"
      />
    </>
  );
}

/** How it is served and who cooks it. */
function KitchenFields({ form }: FieldsProps) {
  const { draft, patch, choices, errors } = form;
  return (
    <>
      <Select
        label="How it’s served"
        value={draft.serviceStyle}
        options={STYLE_OPTIONS}
        onChange={(serviceStyle) => patch({ serviceStyle })}
        testID="menu-style"
      />
      {choices.parts.caterer ? (
        <Select
          label={LABELS.catererId}
          value={draft.catererId}
          options={choices.cooks}
          onChange={(catererId) => patch({ catererId })}
          errorText={errors.catererId}
          testID="menu-cook"
        />
      ) : null}
    </>
  );
}

/** What it costs: only for whoever may set that. */
function CostFields({ form }: FieldsProps) {
  const { draft, patch, choices, errors, fieldRef } = form;
  const { parts, lines } = choices;
  return (
    <>
      {parts.price ? (
        <Input
          label={LABELS.platePrice}
          prefix="₹"
          keyboardType="decimal-pad"
          value={draft.plate}
          onChangeText={(plate) => patch({ plate })}
          placeholder="e.g. 3400"
          helpText="What the family pays for one. They don’t read it here."
          errorText={errors.platePrice}
          ref={fieldRef("platePrice")}
          testID="menu-plate"
        />
      ) : null}
      {parts.line ? (
        <Select
          label={LABELS.budgetLineId}
          value={draft.lineId}
          options={lines}
          onChange={(lineId) => patch({ lineId })}
          errorText={errors.budgetLineId}
          testID="menu-line"
        />
      ) : null}
    </>
  );
}

/**
 * Add a menu to a wedding, or change what one is (TW-35): its name, its function, how it is served, who cooks and what a
 * plate costs. Its dishes come with its versions, on its own page.
 *
 *   <MenuSheet wedding={wedding} menu={null} isOpen={isAdding} onClose={close} />
 */
export function MenuSheet(props: MenuFormTarget) {
  const { menu, isOpen, onClose } = props;
  const form = useMenuForm(props);
  const title = useLast(isOpen ? (menu?.title ?? "Add a menu") : null);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={title ?? "Add a menu"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="menu-submit">
          {menu ? "Save" : "Add the menu"}
        </Button>
      }
      testID="menu-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} />
        <KitchenFields form={form} />
        <CostFields form={form} />
      </Stack>
    </Sheet>
  );
}
