import { PhotoOpening, SectionHeading } from "@/components/site";

import { ServiceBand } from "./service-band";
import { SERVICES } from "./services-content";
import { SERVICES_HEADING_ID } from "./services-ids";

/**
 * The page's opening and the four services under it, each a band of its own. The heading names both, so
 * the services' list is labelled "What we take off your hands".
 */
export function ServicesSection() {
  return (
    <>
      <PhotoOpening
        photo="hero"
        frame={{ left: 60, top: 50 }}
        headingId={SERVICES_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={SERVICES_HEADING_ID} className="max-w-3xl">
            What we take off your hands
          </SectionHeading>
        }
      />
      <ul aria-labelledby={SERVICES_HEADING_ID} className="flex flex-col">
        {SERVICES.map((service, index) => (
          <ServiceBand key={service.title} service={service} isPictureLast={index % 2 === 1} />
        ))}
      </ul>
    </>
  );
}
