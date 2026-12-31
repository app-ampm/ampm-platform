import { Button, Checkbox, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import { FieldAlert } from "@/features/hotels-admin/field-alert";
import { CHANNELS, channelName } from "@/features/invitations/invitation-look";
import { useLast } from "@/features/weddings/use-last";

import { INVITATION_FIELD_LABELS as LABELS, TYPE_OPTIONS, withChannel } from "./invitation-form";
import {
  useInvitationForm,
  type InvitationForm,
  type InvitationFormTarget,
} from "./use-invitation-form";

const TITLE_MAX = 255;

interface FieldsProps {
  readonly form: InvitationForm;
}

/** Every way it can go out, each on its own line: most go out more than one way. */
function ChannelFields({ form: { draft, patch, errors } }: FieldsProps) {
  return (
    <Stack gap={1} role="group" aria-label={LABELS.channels}>
      <Text variant="label">{LABELS.channels}</Text>
      {CHANNELS.map((channel) => (
        <Checkbox
          key={channel}
          label={channelName(channel)}
          checked={draft.channels.includes(channel)}
          onCheckedChange={(isOn) =>
            patch({ channels: withChannel(draft.channels, channel, isOn) })
          }
          testID={`invitation-channel-${channel}`}
        />
      ))}
      {errors.channels ? (
        <FieldAlert text={errors.channels} testID="invitation-channels-error" />
      ) : null}
    </Stack>
  );
}

function Fields({ form }: FieldsProps) {
  const { draft, patch, designs, errors, fieldRef } = form;
  return (
    <Stack gap={4}>
      <Input
        label={LABELS.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        placeholder="e.g. Invitation suite"
        helpText="The family sees it under this name"
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="invitation-title"
      />
      <Select
        label="What it is"
        value={draft.type}
        options={TYPE_OPTIONS}
        onChange={(type) => patch({ type })}
        testID="invitation-type"
      />
      <ChannelFields form={form} />
      {designs.length > 1 ? (
        <Select
          label="Drawn as one of its designs"
          value={draft.designId}
          options={designs}
          onChange={(designId) => patch({ designId })}
          helpText="A version can begin with the pictures the family said yes to there."
          testID="invitation-design"
        />
      ) : null}
    </Stack>
  );
}

/**
 * Add an invitation to a wedding, or change what one is (TW-41): its name, what it is, how it goes out, and the design
 * its cards are. Its words and pictures come with its versions, on its own page.
 *
 *   <InvitationSheet wedding={wedding} invitation={null} isOpen={isAdding} onClose={close} />
 */
export function InvitationSheet(props: InvitationFormTarget) {
  const { invitation, isOpen, onClose } = props;
  const form = useInvitationForm(props);
  const title = useLast(isOpen ? (invitation?.title ?? "Add an invitation") : null);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={title ?? "Add an invitation"}
      footer={
        <Button
          size="lg"
          fullWidth
          loading={form.isPending}
          onPress={form.submit}
          testID="invitation-submit"
        >
          {invitation ? "Save" : "Add the invitation"}
        </Button>
      }
      testID="invitation-sheet"
    >
      <Fields form={form} />
    </Sheet>
  );
}
