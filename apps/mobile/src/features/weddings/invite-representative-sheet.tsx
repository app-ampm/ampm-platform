import { useWeddingFamilyOptions } from "@ampm/api-client";
import type { ClientSide, WeddingFamilyOption } from "@ampm/core";
import {
  Button,
  Callout,
  Input,
  QueryErrorState,
  Select,
  Sheet,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { fieldsNeeded, onlySide, SOMEONE_NEW } from "./representative-form";
import { useRepresentativeForm, type RepresentativeForm } from "./use-representative-form";
import { optionLine, reachWords, sideName } from "./wedding-people.format";

const SIDE_LABELS: Readonly<Record<ClientSide, string>> = {
  bride: "The bride’s side",
  groom: "The groom’s side",
};

interface FieldsProps {
  readonly form: RepresentativeForm;
  readonly sides: readonly ClientSide[];
}

/** Who they are, for someone AMPM has not recorded with the client yet. */
function IdentityFields({ form: { draft, patch, errors } }: Pick<FieldsProps, "form">) {
  return (
    <>
      <Input
        label="Name"
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        maxLength={255}
        errorText={errors.name}
        testID="representative-name"
      />
      <Input
        label="Relation"
        required
        value={draft.relation}
        onChangeText={(relation) => patch({ relation })}
        helpText="Bride, groom, father of the bride…"
        maxLength={255}
        errorText={errors.relation}
        testID="representative-relation"
      />
    </>
  );
}

/** Where the invitation and the code go: asked only for what AMPM does not have. */
function ReachFields({ form: { draft, patch, errors } }: Pick<FieldsProps, "form">) {
  const needs = fieldsNeeded(draft);
  return (
    <>
      {needs.email ? (
        <Input
          label="Email"
          required
          value={draft.email}
          onChangeText={(email) => patch({ email })}
          helpText="The invitation goes here."
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={255}
          errorText={errors.email}
          testID="representative-email"
        />
      ) : null}
      {needs.phone ? (
        <Input
          label="Mobile"
          required
          value={draft.phone}
          onChangeText={(phone) => patch({ phone })}
          helpText="They sign in with a code sent to it. An Indian number can be its ten digits."
          keyboardType="phone-pad"
          errorText={errors.phone}
          testID="representative-phone"
        />
      ) : null}
    </>
  );
}

/** What asking the person chosen comes to, and what is wrong with what AMPM has of them. */
function PersonNote({ form: { draft, errors } }: Pick<FieldsProps, "form">) {
  const { who } = draft;
  if (who === null || who === SOMEONE_NEW) return null;
  const needs = fieldsNeeded(draft);
  // About an email or a mobile the client's record has, which is changed there.
  const fault =
    (needs.email ? undefined : errors.email) ?? (needs.phone ? undefined : errors.phone);
  if (fault) {
    return (
      <Callout kind="danger" title={fault} testID="representative-fault">
        It’s on the client’s page, so change it there first.
      </Callout>
    );
  }
  if (who.signIn === "active") {
    return <Text tone="muted">They sign in already, so the wedding opens to them at once.</Text>;
  }
  const reach = reachWords(who);
  return reach ? <Text tone="muted">{reach}</Text> : null;
}

function SideField({ form: { draft, patch, errors }, sides }: FieldsProps) {
  const only = onlySide(sides);
  if (only) {
    return <Text tone="muted">{`They’ll speak for ${sideName(only)}.`}</Text>;
  }
  return (
    <Select
      label="Speaks for"
      required
      value={draft.side}
      options={sides.map((side) => ({ value: side, label: SIDE_LABELS[side] }))}
      onChange={(side) => patch({ side })}
      placeholder="Choose a side"
      errorText={errors.clientSide}
      testID="representative-side"
    />
  );
}

function WhoField({
  form: { draft, choose, errors },
  people,
}: Pick<FieldsProps, "form"> & { readonly people: readonly WeddingFamilyOption[] }) {
  const options = [
    ...people.map((person) => ({
      value: person.contactId,
      label: person.name,
      description: optionLine(person),
    })),
    { value: SOMEONE_NEW, label: "Someone else", description: "Not recorded with this client yet" },
  ];
  const { who } = draft;
  return (
    <Select
      label="Who"
      required
      value={who === null || who === SOMEONE_NEW ? who : who.contactId}
      options={options}
      onChange={(value) => choose(people.find((each) => each.contactId === value) ?? SOMEONE_NEW)}
      placeholder="Choose someone"
      errorText={errors.who}
      testID="representative-who"
    />
  );
}

/** Asked for only while the sheet is open, so the choices are those of now. */
function InviteFields({ projectId, form, sides }: FieldsProps & { readonly projectId: string }) {
  const people = useWeddingFamilyOptions(projectId);
  if (people.isError) {
    return <QueryErrorState error={people.error} onRetry={() => void people.refetch()} />;
  }
  if (people.isPending) return <Skeleton className="h-13 w-full" />;
  return (
    <Stack gap={4}>
      <Text>
        They see everything in this wedding and can say yes to it. One person for each side.
      </Text>
      <WhoField form={form} people={people.data.items} />
      <SideField form={form} sides={sides} />
      {fieldsNeeded(form.draft).identity ? <IdentityFields form={form} /> : null}
      <ReachFields form={form} />
      <PersonNote form={form} />
    </Stack>
  );
}

/** One who signs in already is let in, not invited. */
const submitLabel = ({ draft: { who } }: RepresentativeForm): string =>
  who !== null && who !== SOMEONE_NEW && who.signIn === "active"
    ? "Open it to them"
    : "Send the invitation";

export interface InviteRepresentativeSheetProps {
  readonly projectId: string;
  /** The sides nobody speaks for yet. */
  readonly sides: readonly ClientSide[];
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Ask someone to represent the family on a wedding (D-309): one of the client's people or someone new, for
 * the bride's side or the groom's, giving only what AMPM does not have of them.
 *
 *   <InviteRepresentativeSheet projectId={id} sides={openSides(family)} open={isOpen} onClose={close} />
 */
export function InviteRepresentativeSheet(props: InviteRepresentativeSheetProps) {
  const { projectId, sides, open, onClose } = props;
  const form = useRepresentativeForm(props);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Invite the family"
      footer={
        <Button
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="representative-submit"
        >
          {submitLabel(form)}
        </Button>
      }
      testID="invite-representative"
    >
      {open ? <InviteFields projectId={projectId} form={form} sides={sides} /> : null}
    </Sheet>
  );
}
