import type { HotelFormDraftView } from "@ampm/core";
import { TextField } from "@ampm/web-forms";

import { FileSlot } from "../files/file-slot";
import type { HotelFormSite } from "../hotel-form-provider";
import { textField } from "./bindings";
import { factSheetId, type FactSheetFields } from "./fact-sheet.form";
import { FieldPart } from "./field-group";
import { withField } from "./field-values";
import { FACT_SHEET_FIELDS_COPY as COPY } from "./section-fields-copy";
import type { SectionEditor } from "./use-section-editor";

/**
 * Fact sheet and media (plan §5.1: 4.1 to 4.3 and 6.1; D-197): when the fact sheet was last updated, then
 * upload field 1 (the fact sheet), the floor plans and the property's photos. The section is complete
 * once it has the month and a kept fact sheet (the API decides on each save and upload).
 *
 *   <FactSheetSection editor={editor} site={site} draft={draft} />
 */
export function FactSheetSection({
  editor,
  site,
  draft,
}: {
  readonly editor: SectionEditor<FactSheetFields>;
  readonly site: HotelFormSite;
  readonly draft: HotelFormDraftView;
}) {
  return (
    <>
      <FieldPart>
        <TextField
          label={COPY.factSheetAsOf}
          help={COPY.factSheetAsOfHelp}
          type="month"
          hint={COPY.factSheetAsOfHint}
          {...textField(
            editor,
            factSheetId("factSheetAsOf"),
            editor.fields.factSheetAsOf,
            (fields, month) => withField(fields, "factSheetAsOf", month),
          )}
        />
        <FileSlot site={site} draft={draft} place={{ slot: "fact_sheet", rowId: null }} />
      </FieldPart>
      <FieldPart>
        <FileSlot site={site} draft={draft} place={{ slot: "floor_plan", rowId: null }} />
      </FieldPart>
      <FieldPart>
        <FileSlot site={site} draft={draft} place={{ slot: "photo_property", rowId: null }} />
      </FieldPart>
    </>
  );
}
