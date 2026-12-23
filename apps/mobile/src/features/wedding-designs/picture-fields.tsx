import type { MediaRightsStatus } from "@ampm/core";
import { Input, Stack } from "@ampm/ui";

import { MediaOptionPicker } from "@/features/hotels-admin/media-option-picker";
import { RIGHTS_OPTIONS, rightsLabel } from "@/features/hotels-admin/media.format";

const CAPTION_MAX = 500;

export interface PictureDraft {
  readonly caption: string;
  readonly rights: MediaRightsStatus;
}

export interface PictureFieldsProps {
  readonly draft: PictureDraft;
  readonly onChange: (next: Partial<PictureDraft>) => void;
}

/** What is said of a design's picture: its caption, and whether AMPM may use it. */
export function PictureFields({ draft, onChange }: PictureFieldsProps) {
  return (
    <Stack gap={4}>
      <Input
        label="Caption"
        value={draft.caption}
        onChangeText={(caption) => onChange({ caption })}
        placeholder="e.g. The stage from the lawn"
        maxLength={CAPTION_MAX}
        helpText="The family reads this under the picture"
        testID="design-picture-caption"
      />
      <MediaOptionPicker
        label="May we use it?"
        value={draft.rights}
        options={RIGHTS_OPTIONS}
        optionLabel={rightsLabel}
        onChange={(rights) => onChange({ rights })}
        testID="design-picture-rights"
      />
    </Stack>
  );
}
