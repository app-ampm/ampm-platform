import type { VendorProposalItem } from "@ampm/core";
import { Button, Row, Stack } from "@ampm/ui";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { PriceFields } from "./price-fields";
import { PriceFile } from "./price-file";
import { usePriceForm, type PriceFormProps } from "./use-price-form";
import type { PriceRights } from "./use-vendor-price-permissions";
import { VersionStanding } from "./version-standing";

export interface PriceEditorProps extends PriceFormProps {
  /** The vendor's own, the newest first. */
  readonly versions: readonly VendorProposalItem[];
  readonly rights: Pick<PriceRights, "canShare">;
  /** Whether the save may lead the page: not while the vendor itself is still to be sent. */
  readonly isMain: boolean;
  readonly onShare: () => void;
  /** Leaves a version that is not begun yet. */
  readonly onCancel: () => void;
}

/** What comes next leads: the save while something is typed, then the sending of what is saved. */
function EditorButtons({
  form,
  target,
  rights,
  isMain,
  onShare,
  onCancel,
}: Omit<PriceEditorProps, "wedding" | "onBegun"> & {
  readonly form: ReturnType<typeof usePriceForm>;
}) {
  const needsSave = target.isNew || form.isChanged;
  return (
    <Row gap={2.5} wrap>
      {rights.canShare && !needsSave ? (
        <Button size="lg" icon="send" onPress={onShare} testID="price-share">
          Share with the family
        </Button>
      ) : null}
      {needsSave ? (
        <Button
          size="lg"
          variant={isMain ? "primary" : "secondary"}
          loading={form.isPending}
          onPress={form.submit}
          testID="price-save"
        >
          Save the draft
        </Button>
      ) : null}
      {target.isNew ? (
        <Button variant="link" onPress={onCancel} testID="price-cancel">
          Not now
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * Write what the family is offered for a vendor's work, or change it before they see it (AOfferEdit, TW-39, D-332), on
 * the vendor's own page. A new version starts from the last one, so only what is different is typed; leaving the page
 * asks first while anything is not saved.
 *
 *   <PriceEditor wedding={wedding} target={target} rights={rights} isMain onShare={share} … />
 */
export function PriceEditor(props: PriceEditorProps) {
  const { wedding, target, versions } = props;
  const form = usePriceForm(props);
  const page = useUnsavedPage(form.isChanged);
  const draft = target.isNew ? undefined : target.version;
  return (
    <Stack gap={5} testID="price-editor">
      <VersionStanding versions={versions} option={target.option} />
      <PriceFields form={form} />
      {draft ? <PriceFile projectId={wedding.id} version={draft} canAttach /> : null}
      <EditorButtons {...props} form={form} />
      <UnsavedSheet {...page} />
    </Stack>
  );
}
