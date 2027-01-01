import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { ChoiceSegments, TextField } from "@ampm/web-forms";
import { cardStyles, cn, textStyles } from "@ampm/ui/styles";
import {
  guestAgeBand,
  RSVP_ADDED_NAME_MAX,
  type GuestAgeBand,
  type RsvpHousehold,
} from "@ampm/core";

import { FormButton } from "@/components/form/form-button";

import { PlusButton } from "./plus-button";
import { useRsvpCopy } from "./rsvp-copy";
import { withBrought, withoutBrought, type Brought } from "./rsvp-draft";
import { useRsvpSite } from "./rsvp-provider";

type Somebody = Omit<Brought, "id">;

interface BringingProps {
  /** How many people the invitation lets them add, and how many of those are left. */
  readonly mayAdd: number;
  readonly left: number;
  /** The line that says so: focus goes to it after a change, since the button pressed may be gone. */
  readonly line: RefObject<HTMLParagraphElement | null>;
  readonly bring: (somebody: Somebody) => void;
}

/**
 * Whom the household brings, within its allowance (AC-10.4), and how to change it.
 *
 *   const { takeOff, ...bringing } = useBringing(household);
 */
export function useBringing({
  mayAdd,
}: Pick<RsvpHousehold, "mayAdd">): BringingProps & { readonly takeOff: (id: string) => void } {
  const { draft, edit } = useRsvpSite();
  const line = useRef<HTMLParagraphElement>(null);
  return {
    mayAdd,
    left: mayAdd - draft.brought.length,
    line,
    bring: (somebody) =>
      edit((from) => withBrought(from, { id: crypto.randomUUID(), ...somebody })),
    takeOff: (id) => {
      edit((from) => withoutBrought(from, id));
      line.current?.focus();
    },
  };
}

interface BringFormProps extends Pick<BringingProps, "bring"> {
  readonly onClose: () => void;
}

function useBringForm({ bring, onClose }: BringFormProps) {
  const { bring: copy } = useRsvpCopy();
  const [somebody, setSomebody] = useState<Somebody>({ name: "", ageBand: "adult" });
  const [error, setError] = useState<string>();
  const set = (change: Partial<Somebody>) => setSomebody((was) => ({ ...was, ...change }));
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const name = somebody.name.trim();
    if (name === "") return setError(copy.nameMissing);
    bring({ ...somebody, name });
    return onClose();
  };
  const form = useRef<HTMLFormElement>(null);
  // The button that opened it is gone, and focus with it.
  useEffect(() => form.current?.querySelector("input")?.focus(), []);
  return { somebody, set, error, form: { ref: form, onSubmit } };
}

/** Their name, and whether they are a child. */
function BringForm(props: BringFormProps) {
  const { bring: copy, coming } = useRsvpCopy();
  const { somebody, set, error, form } = useBringForm(props);
  const ages = guestAgeBand.options.map((value) => ({ value, label: coming.ages[value] }));
  return (
    <form {...form} noValidate className="flex flex-col gap-5 pt-2">
      <TextField
        id="rsvp-bring-name"
        label={copy.name}
        value={somebody.name}
        onChange={({ target }) => set({ name: target.value })}
        error={error}
        autoComplete="off"
        maxLength={RSVP_ADDED_NAME_MAX}
        required
      />
      <ChoiceSegments
        name="rsvp-bring-age"
        legend={copy.age}
        look="outline"
        options={ages}
        value={somebody.ageBand}
        onChange={({ target }) => set({ ageBand: target.value as GuestAgeBand })}
      />
      <div className="flex gap-2.5">
        <FormButton variant="secondary" onClick={props.onClose}>
          {copy.cancel}
        </FormButton>
        <span className="flex flex-1 flex-col lg:w-48 lg:flex-none">
          <FormButton type="submit" variant="secondary" isWide>
            {copy.add}
          </FormButton>
        </span>
      </div>
    </form>
  );
}

/**
 * Whom the household may still bring (GR-02, AC-10.4, ARsvpAdd), under who is coming. A household that may bring nobody sees
 * nothing of it; the server holds the number, whatever this page shows.
 *
 *   <BringSomebody {...bringing} />
 */
export function BringSomebody({ mayAdd, left, line, bring }: BringingProps) {
  const { bring: copy } = useRsvpCopy();
  const [isOpen, setOpen] = useState(false);
  if (mayAdd === 0) return null;
  const close = () => {
    setOpen(false);
    line.current?.focus();
  };
  return (
    <div
      className={
        isOpen
          ? cn(cardStyles({ padding: "none" }), "gap-2 px-5 py-5 md:p-8")
          : "flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-subtle pt-3 lg:-mt-6 lg:border-t-0"
      }
    >
      {isOpen ? <h2 className={textStyles({ variant: "heading" })}>{copy.open}</h2> : null}
      {/* One line in both, so the focus it takes after a change stays on it. */}
      <p
        ref={line}
        tabIndex={-1}
        className={cn(textStyles({ tone: "body" }), "text-md outline-none")}
      >
        {left > 0 ? copy.left(left) : copy.full}
      </p>
      {left <= 0 ? null : isOpen ? (
        <BringForm bring={bring} onClose={close} />
      ) : (
        <PlusButton onClick={() => setOpen(true)}>{copy.open}</PlusButton>
      )}
    </div>
  );
}
