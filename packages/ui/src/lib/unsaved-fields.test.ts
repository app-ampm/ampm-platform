import { createUnsavedFields } from "./unsaved-fields";

/** A field whose value a test sets, as a form would. */
function field(first: unknown) {
  const held = { value: first };
  return { held, read: () => held.value };
}

describe("createUnsavedFields", () => {
  it("has no changes until a field holds something else than before the first change", () => {
    const fields = createUnsavedFields();
    const note = field("");
    fields.add("note", note.read);
    note.held.value = "Filled in from the record";
    expect(fields.hasChanges()).toBe(false);
    fields.beforeChange();
    expect(fields.hasChanges()).toBe(false);
    note.held.value = "Lake view";
    expect(fields.hasChanges()).toBe(true);
    fields.beforeChange();
    note.held.value = "Filled in from the record";
    expect(fields.hasChanges()).toBe(false);
  });

  it("compares a field that came later with what it held when it was first changed", () => {
    const fields = createUnsavedFields();
    fields.add("note", field("").read);
    fields.beforeChange();
    const other = field("Other");
    const remove = fields.add("other", other.read);
    expect(fields.hasChanges()).toBe(false);
    fields.beforeChange();
    other.held.value = "Another";
    expect(fields.hasChanges()).toBe(true);
    remove();
    expect(fields.hasChanges()).toBe(false);
  });

  it("forgets what a form started with when the next one opens", () => {
    const fields = createUnsavedFields();
    const name = field("The Lake Pavilion");
    fields.add("name", name.read);
    fields.beforeChange();
    name.held.value = "Rose Fort Palace";
    fields.forget();
    expect(fields.hasChanges()).toBe(false);
  });
});
