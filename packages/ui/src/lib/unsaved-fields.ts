/** What a field of a form holds now. */
type ReadField = () => unknown;

/** The fields of one form, and whether any holds something else than before the person first changed one. */
export interface UnsavedFields {
  /** Counts a field for as long as it is on the form; call what it returns when the field goes. */
  readonly add: (id: string, read: ReadField) => () => void;
  /** To call as a change begins, while the fields still hold what they held before it. */
  readonly beforeChange: () => void;
  readonly hasChanges: () => boolean;
  /** Starts over: what the fields hold by the next change is what they started with. */
  readonly forget: () => void;
}

/**
 * Compares a form with how it stood when the person first touched it, not with how it was drawn: the app
 * fills a form in from its record after opening it, and that is no change of theirs. A field that
 * comes later is compared with what it held at the first change after it came.
 *
 *   const fields = createUnsavedFields();
 *   fields.add("note", () => note);
 *   fields.beforeChange(); // then the note changes
 *   fields.hasChanges(); // true, until the note is what it was
 */
export function createUnsavedFields(): UnsavedFields {
  const fields = new Map<string, ReadField>();
  const before = new Map<string, unknown>();
  return {
    add: (id, read) => {
      fields.set(id, read);
      return () => {
        fields.delete(id);
        before.delete(id);
      };
    },
    beforeChange: () => {
      for (const [id, read] of fields) if (!before.has(id)) before.set(id, read());
    },
    hasChanges: () =>
      [...fields].some(([id, read]) => before.has(id) && !Object.is(before.get(id), read())),
    forget: () => before.clear(),
  };
}
