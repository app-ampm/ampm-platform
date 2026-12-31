import { cn, textStyles } from "@ampm/ui/styles";

import {
  ButtonLink,
  ENQUIRY_HREF,
  Photo,
  SectionHeading,
  bandGroundStyles,
} from "@/components/site";

import type { Service } from "./services-content";

/** What a service covers: an outlined tag, but a plain list item, since nothing here is selectable. */
const TAG = cn(
  textStyles({ weight: "bold" }),
  "flex min-h-9.5 items-center rounded-full border-1.5 border-primary px-4 text-md",
);

/** The words' half of the band, on the page's gutter at the outer side. */
function ServiceText({ service }: { readonly service: Service }) {
  return (
    <div className="flex flex-col items-start justify-center gap-4 px-5 py-9 md:px-10 md:py-14 lg:w-1/2 lg:gap-4.5 lg:px-14 xl:px-20 xl:py-24">
      <SectionHeading>{service.title}</SectionHeading>
      <p className={cn(textStyles(), "max-w-lg md:text-lg xl:text-xl")}>{service.description}</p>
      <ul className="flex flex-wrap gap-2">
        {service.tags.map((tag) => (
          <li key={tag} className={TAG}>
            {tag}
          </li>
        ))}
      </ul>
      <ButtonLink
        href={ENQUIRY_HREF}
        size="lg"
        // On deep peacock the pearl pill, as on the other dark band; elsewhere the band's own action.
        variant={service.ground === "peacock" ? "paper" : "primary"}
        className="mt-1"
      >
        Ask about this
        <span className="sr-only">: {service.title}</span>
      </ButtonLink>
    </div>
  );
}

export interface ServiceBandProps {
  readonly service: Service;
  /** The picture goes on the right from a desk (the second and fourth services). */
  readonly isPictureLast: boolean;
}

/**
 * One service from edge to edge: its photograph fills one half and its words the other, sides alternating
 * down the page. Below 1024 the photograph leads and the words follow.
 */
export function ServiceBand({ service, isPictureLast }: ServiceBandProps) {
  return (
    <li
      className={cn(
        bandGroundStyles({ ground: service.ground }),
        "flex flex-col",
        isPictureLast ? "lg:flex-row-reverse" : "lg:flex-row",
      )}
    >
      <div className="relative h-64 md:h-96 lg:h-auto lg:min-h-112 lg:w-1/2">
        <Photo
          name={service.photo}
          sizes="(min-width: 1024px) 50vw, 100vw"
          // Absolute: the picture fills its half however tall the words beside it grow.
          className="absolute inset-0"
        />
      </div>
      <ServiceText service={service} />
    </li>
  );
}
