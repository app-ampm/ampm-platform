import { cn, textStyles, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import {
  Band,
  ClosingBand,
  GroundPlan,
  Photo,
  PhotoBand,
  PhotoOpening,
  SectionHeading,
  siteHalfStyles,
} from "@/components/site";

import { EXPERTISE_COPY as COPY, SERVICES, SERVICE_IDS, type Service } from "./expertise-content";
import { CoversList, DiscussLink } from "./service-parts";
import { SampleCues } from "./sample-cues";
import { ServicesNav } from "./services-nav";

export const EXPERTISE_HEADING_ID = "expertise-heading";
const EXPERTISE_CTA_HEADING_ID = "expertise-cta-heading";
const LEAD = cn(textStyles({ tone: "body" }), "text-lg lg:text-lg");

/** The id of a service's heading, which names its part of the page. */
const headingIdOf = ({ key }: Service) => `${SERVICE_IDS[key]}-heading`;

/** A service's words on ivory, beside a drawing or a sample. */
function ServiceWords({ service }: { readonly service: Service }) {
  return (
    <div className="flex flex-col gap-6 lg:w-2/5 xl:w-5/12">
      <SectionHeading id={headingIdOf(service)}>{service.name}</SectionHeading>
      <p className={LEAD}>{service.text}</p>
      <CoversList covers={service.covers} />
      <DiscussLink service={service.name} />
    </div>
  );
}

function ArchitectureSection() {
  return (
    <Band
      ground="ivory"
      id={SERVICE_IDS.architecture}
      labelledBy={headingIdOf(SERVICES.architecture)}
      className="gap-9 lg:flex-row lg:items-center lg:gap-18"
    >
      <ServiceWords service={SERVICES.architecture} />
      <GroundPlan label={COPY.planLabel} className="lg:w-auto lg:min-w-0 lg:flex-1" />
    </Band>
  );
}

function DestinationSection() {
  const { name, text } = SERVICES.destination;
  return (
    <PhotoBand
      photo="tree"
      frame={{ left: 50, top: 55 }}
      id={SERVICE_IDS.destination}
      labelledBy={headingIdOf(SERVICES.destination)}
      className="lg:min-h-160"
    >
      <SectionHeading id={headingIdOf(SERVICES.destination)} className="xl:max-w-4xl xl:text-6.5xl">
        {name}
      </SectionHeading>
      <div className="flex max-w-md flex-col gap-3.5">
        <p className={LEAD}>{text}</p>
        <DiscussLink service={name} />
      </div>
    </PhotoBand>
  );
}

interface HalfProps {
  readonly service: Service;
  readonly photo: PhotoName;
  readonly frame: PhotoFrame;
  readonly side: "left" | "right";
}

/** Half a page for a service: its photograph, and the words under it. */
function Half({ service, photo, frame, side }: HalfProps) {
  return (
    <section
      id={SERVICE_IDS[service.key]}
      aria-labelledby={headingIdOf(service)}
      className="flex flex-col lg:w-1/2"
    >
      <Photo
        name={photo}
        frame={frame}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="h-72 md:h-112"
      />
      <div
        className={cn(
          siteHalfStyles(side),
          "flex flex-col gap-5 px-5 pb-14 pt-9 md:px-10 md:pb-16 md:pt-11 xl:px-18",
        )}
      >
        <SectionHeading id={headingIdOf(service)} className="text-4xl md:text-5xl xl:text-5.5xl">
          {service.name}
        </SectionHeading>
        <p className={textStyles({ tone: "body" })}>{service.text}</p>
        <CoversList covers={service.covers} />
        <DiscussLink service={service.name} />
      </div>
    </section>
  );
}

function VendorsSection() {
  return (
    <Band
      ground="ivory"
      id={SERVICE_IDS.vendors}
      labelledBy={headingIdOf(SERVICES.vendors)}
      className="gap-9 lg:flex-row lg:items-center lg:gap-18"
    >
      <ServiceWords service={SERVICES.vendors} />
      <SampleCues className="lg:flex-1" />
    </Band>
  );
}

/** Looking after the guests and the advice, half the page each at a desk. */
function TwoServices() {
  return (
    <div className="flex flex-col lg:flex-row">
      <Half
        service={SERVICES.hospitality}
        photo="pavilion2"
        frame={{ left: 30, top: 50 }}
        side="left"
      />
      <Half
        service={SERVICES.consultancy}
        photo="book"
        frame={{ left: 60, top: 50 }}
        side="right"
      />
    </div>
  );
}

/** PUB-03, what AMPM does (AsExpertise): five services, each with its part of the page, and the way to ask about one. */
export function ExpertisePage() {
  return (
    <>
      <PhotoOpening
        photo="hero"
        frame={{ left: 60, top: 50 }}
        headingId={EXPERTISE_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={EXPERTISE_HEADING_ID} className="max-w-4xl">
            {COPY.title}
          </SectionHeading>
        }
      >
        <p className={LEAD}>{COPY.lead}</p>
      </PhotoOpening>
      <ServicesNav />
      <ArchitectureSection />
      <DestinationSection />
      <TwoServices />
      <VendorsSection />
      <ClosingBand
        headingId={EXPERTISE_CTA_HEADING_ID}
        title={COPY.closingTitle}
        body={COPY.closingText}
        photo="mandap"
        frame={{ left: 36, top: 50 }}
      />
    </>
  );
}
