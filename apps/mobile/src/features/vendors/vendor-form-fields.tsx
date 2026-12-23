import { useVendorCategories } from "@ampm/api-client";
import { Columns, FilterChip, Input, Row, Select, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { LONG_TEXT_MAX } from "@/features/hotels-admin/hotel-form-fields";

import type { VendorForm } from "./use-vendor-form";
import { offeredCategories, VENDOR_LABELS, withOther, withPrimary } from "./vendor-form";
import { VENDOR_STATUS_OPTIONS } from "./vendors.format";

const TEXT_MAX = 255;

interface CardProps {
  readonly form: VendorForm;
}

/** What they do first, and the rest as pills to tick. */
function WorkFields({ form }: CardProps) {
  const { draft, patch, errors, opened, fieldRef } = form;
  const categories = offeredCategories(useVendorCategories().data?.items ?? [], opened);
  const others = categories.filter(({ id }) => id !== draft.primaryCategoryId);
  return (
    <>
      <Select
        label={VENDOR_LABELS.primaryCategoryId}
        value={draft.primaryCategoryId}
        options={categories.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(id) => patch(withPrimary(draft, id))}
        placeholder="Choose what they do first"
        errorText={errors.primaryCategoryId}
        required
        ref={fieldRef("primaryCategoryId")}
        testID="vendor-category"
      />
      <Stack gap={2}>
        <Text variant="label">{VENDOR_LABELS.otherCategoryIds}</Text>
        <Row gap={2} wrap>
          {others.map(({ id, key, name }) => (
            <FilterChip
              key={id}
              kind="filter"
              label={name}
              selected={draft.otherCategoryIds.includes(id)}
              onPress={() => patch(withOther(draft, id))}
              testID={`vendor-also-${key}`}
            />
          ))}
        </Row>
        {errors.otherCategoryIds ? (
          <Text tone="alert" className="text-md">
            {errors.otherCategoryIds}
          </Text>
        ) : null}
      </Stack>
    </>
  );
}

/** Where they are, and how far they travel. */
function WhereFields({ form }: CardProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={VENDOR_LABELS.baseCity}
        value={draft.baseCity}
        onChangeText={(baseCity) => patch({ baseCity })}
        placeholder="e.g. Udaipur"
        errorText={errors.baseCity}
        maxLength={TEXT_MAX}
        autoCapitalize="words"
        ref={fieldRef("baseCity")}
        testID="vendor-city"
      />
      <Input
        label={VENDOR_LABELS.serviceArea}
        value={draft.serviceArea}
        onChangeText={(serviceArea) => patch({ serviceArea })}
        placeholder="e.g. Rajasthan, and further for three days or more"
        errorText={errors.serviceArea}
        maxLength={TEXT_MAX}
        ref={fieldRef("serviceArea")}
        testID="vendor-area"
      />
    </>
  );
}

function WhoTheyAre({ form }: CardProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <Panel title="Who they are" testID="vendor-form-who">
      <Stack gap={4}>
        <Input
          label={VENDOR_LABELS.name}
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          errorText={errors.name}
          maxLength={TEXT_MAX}
          autoCapitalize="words"
          required
          ref={fieldRef("name")}
          testID="vendor-name"
        />
        <WorkFields form={form} />
        <WhereFields form={form} />
      </Stack>
    </Panel>
  );
}

function WhatFamiliesRead({ form }: CardProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <Panel title="For families" testID="vendor-form-families">
      <Input
        label={VENDOR_LABELS.descriptionClient}
        value={draft.descriptionClient}
        onChangeText={(descriptionClient) => patch({ descriptionClient })}
        placeholder="e.g. Two photographers, two filmmakers and a drone"
        helpText="Families read this beside their name and their pictures. Never a phone number or a price."
        errorText={errors.descriptionClient}
        maxLength={LONG_TEXT_MAX}
        multiline
        ref={fieldRef("descriptionClient")}
        testID="vendor-description"
      />
    </Panel>
  );
}

/** Their pages, and the number their invoices carry. */
function RecordFields({ form }: CardProps) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Input
        label={VENDOR_LABELS.website}
        value={draft.website}
        onChangeText={(website) => patch({ website })}
        placeholder="e.g. https://theirname.in"
        errorText={errors.website}
        keyboardType="url"
        autoCapitalize="none"
        ref={fieldRef("website")}
        testID="vendor-website"
      />
      <Input
        label={VENDOR_LABELS.instagramHandle}
        value={draft.instagramHandle}
        onChangeText={(instagramHandle) => patch({ instagramHandle })}
        placeholder="e.g. @theirname"
        errorText={errors.instagramHandle}
        autoCapitalize="none"
        ref={fieldRef("instagramHandle")}
        testID="vendor-instagram"
      />
      <Input
        label={VENDOR_LABELS.gstin}
        value={draft.gstin}
        onChangeText={(gstin) => patch({ gstin })}
        errorText={errors.gstin}
        autoCapitalize="characters"
        ref={fieldRef("gstin")}
        testID="vendor-gstin"
      />
    </>
  );
}

/** Where AMPM stands with them, and the pages and number only the team reads. */
function ForTheTeam({ form }: CardProps) {
  const { draft, patch, errors } = form;
  return (
    <Panel title="For the team" testID="vendor-form-team">
      <Stack gap={4}>
        <Select
          label={VENDOR_LABELS.status}
          value={draft.status}
          options={VENDOR_STATUS_OPTIONS}
          onChange={(status) => patch({ status })}
          errorText={errors.status}
          testID="vendor-status"
        />
        <RecordFields form={form} />
      </Stack>
    </Panel>
  );
}

/** The form's cards: who they are and what families read, with what the team keeps beside them on a computer. */
export function VendorFormFields({ form }: CardProps) {
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start">
      <Stack key="who" gap={4.5}>
        <WhoTheyAre form={form} />
        <WhatFamiliesRead form={form} />
      </Stack>
      <ForTheTeam key="team" form={form} />
    </Columns>
  );
}
