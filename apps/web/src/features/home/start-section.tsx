import Link from "next/link";

import {
  buttonLabelStyles,
  buttonStyles,
  cn,
  fieldLabelStyles,
  fieldStyles,
  fieldTextStyles,
  textStyles,
} from "@ampm/ui/styles";

import { DayInput } from "@ampm/web-forms";

import { DAY_HINT } from "@/components/form/day-hint";
import { Band, DEMO_HREF, ENQUIRY_HREF, SectionHeading, textLinkStyles } from "@/components/site";
import type { ENQUIRY_PARAMS } from "@/components/contact/contact-request";

import { HOME_COPY } from "./home-content";
import { START_HEADING_ID } from "./home-ids";

interface QuestionProps {
  /** The name the contact page reads it by. */
  readonly name: (typeof ENQUIRY_PARAMS)[number];
  readonly label: string;
  readonly type?: "text" | "number" | "date" | undefined;
}

/** One underlined field. */
function Question({ name, label, type = "text" }: QuestionProps) {
  const box = {
    name,
    autoComplete: "off",
    className: cn(fieldTextStyles({ look: "line" }), "min-w-0 tabular-nums"),
  } as const;
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className={fieldLabelStyles}>{label}</span>
      <span className={fieldStyles({ look: "line" })}>
        {type === "date" ? (
          <DayInput type={type} hint={DAY_HINT} {...box} />
        ) : (
          <input
            type={type}
            {...(type === "number" ? { min: 1, inputMode: "numeric" as const } : {})}
            {...box}
          />
        )}
      </span>
    </label>
  );
}

/**
 * The end of the home page: the first questions of the enquiry, which the contact page opens with written in. It asks
 * nothing about the person, because what is sent stands in the address; the name and the number are asked there.
 */
export function StartSection() {
  return (
    <Band ground="ivory" labelledBy={START_HEADING_ID} className="gap-10 lg:flex-row lg:gap-18">
      <div className="flex flex-col gap-6 lg:flex-1">
        <SectionHeading id={START_HEADING_ID} className="xl:text-6.5xl">
          {HOME_COPY.startTitle}
        </SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-md")}>{HOME_COPY.startText}</p>
        <Link href={DEMO_HREF} className={cn(textLinkStyles("primary"), "text-base")}>
          {HOME_COPY.demo}
        </Link>
      </div>
      <form action={ENQUIRY_HREF} className="grid gap-x-8 gap-y-7 md:grid-cols-2 lg:flex-1">
        <Question name="destination" label={HOME_COPY.destination} />
        <Question name="guests" label={HOME_COPY.guests} type="number" />
        <Question name="from" label={HOME_COPY.dateFrom} type="date" />
        <Question name="to" label={HOME_COPY.dateTo} type="date" />
        <div className="flex flex-col items-start gap-3.5 md:col-span-2 md:flex-row md:items-center md:gap-6">
          <button type="submit" className={buttonStyles({ variant: "gold", size: "lg" })}>
            <span className={buttonLabelStyles({ variant: "gold", size: "lg" })}>
              {HOME_COPY.request}
            </span>
          </button>
          <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
            {HOME_COPY.requestNote}
          </p>
        </div>
      </form>
    </Band>
  );
}
