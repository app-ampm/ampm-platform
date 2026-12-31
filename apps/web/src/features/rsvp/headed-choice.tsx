import { useRef, type ReactNode, type Ref } from "react";
import { cn, filterChipLabelStyles, filterChipStyles, textStyles } from "@ampm/ui/styles";
import { hiddenNativeInputStyles, peerFocusRingStyles } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";

interface Option<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

export interface HeadedGroupProps {
  /** Names its heading: "arrival" gives `rsvp-arrival-legend`. */
  readonly name: string;
  readonly title: string;
  readonly children: ReactNode;
}

const legendOf = (name: string) => `rsvp-${name}-legend`;

/** A part of a step under its own heading, which names its fields too. */
export function HeadedGroup({ name, title, children }: HeadedGroupProps) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4.5">
      <legend id={legendOf(name)} className="mb-3.5">
        <h2 className={cn(textStyles({ variant: "heading" }), "text-3xl")}>{title}</h2>
      </legend>
      {children}
    </fieldset>
  );
}

interface PillProps extends Option<string> {
  readonly name: string;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
  readonly inputRef: Ref<HTMLInputElement> | undefined;
}

/** One answer, as a native radio over its pill: brown inside a gold line once it is chosen. */
function Pill({ name, value, label, isChosen, onChoose, inputRef }: PillProps) {
  return (
    <label className="group relative flex min-w-0">
      <input
        ref={inputRef}
        type="radio"
        name={name}
        value={value}
        checked={isChosen}
        onChange={onChoose}
        className={hiddenNativeInputStyles}
      />
      <span
        className={cn(filterChipStyles({ selected: isChosen, nested: true }), peerFocusRingStyles)}
      >
        <span className={filterChipLabelStyles({ selected: isChosen })}>{label}</span>
      </span>
    </label>
  );
}

export interface HeadedChoiceProps<Value extends string> extends Omit<
  HeadedGroupProps,
  "children"
> {
  readonly options: readonly Option<Value>[];
  /** Null until they press one. */
  readonly value: Value | null;
  readonly onChange: (value: Value | null) => void;
  /** Takes the answer back: "We don't know yet". */
  readonly clearLabel: string;
  /** What is asked next, once something is chosen. */
  readonly children?: ReactNode;
}

/**
 * A question of the journey under its own heading, answered with a pill, with what it asks next and a way to take the
 * answer back (ARsvpTravel).
 *
 *   <HeadedChoice name="room" title="Do you need a room?" options={yesOrNo} value={needsRoom} … />
 */
export function HeadedChoice<Value extends string>(props: HeadedChoiceProps<Value>) {
  const { name, title, options, value: chosen, onChange, clearLabel, children } = props;
  const first = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange(null);
    // The button that did it is gone: focus goes on to the first answer.
    first.current?.focus();
  };
  return (
    <HeadedGroup name={name} title={title}>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, label }, index) => (
          <Pill
            key={value}
            {...{ value, label }}
            name={`rsvp-${name}`}
            isChosen={value === chosen}
            onChoose={() => onChange(value)}
            inputRef={index === 0 ? first : undefined}
          />
        ))}
      </div>
      {chosen === null ? null : (
        <>
          {children}
          <span className="flex">
            <FormButton variant="link" onClick={clear} describedBy={legendOf(name)}>
              {clearLabel}
            </FormButton>
          </span>
        </>
      )}
    </HeadedGroup>
  );
}
