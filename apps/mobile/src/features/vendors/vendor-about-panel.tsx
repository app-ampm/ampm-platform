import type { ReactNode } from "react";

import { formatDay, type VendorProfile } from "@ampm/core";
import { Link, Section, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { vendorWork } from "./vendors.format";

interface VendorOf {
  readonly vendor: VendorProfile;
}

/**
 * What a family reads of a vendor once it is offered to them (AVendorEdit): AMPM's words for them, what they do and
 * where.
 *
 *   <WhatFamiliesSee vendor={vendor} />
 */
export function WhatFamiliesSee({ vendor }: VendorOf) {
  const { descriptionClient, baseCity, serviceArea } = vendor;
  return (
    <Section title="What families see" testID="vendor-about">
      <Text tone={descriptionClient ? "body" : "muted"}>
        {descriptionClient ?? "No words for families yet."}
      </Text>
      <FactRows
        items={[
          { key: "work", label: "Does", value: vendorWork(vendor) },
          { key: "city", label: "Based in", value: baseCity },
          { key: "area", label: "Travels to", value: serviceArea },
        ]}
      />
    </Section>
  );
}

const instagramUrl = (handle: string): string => `https://www.instagram.com/${handle}/`;

function OpenOutside({ url, name }: { readonly url: string; readonly name: string }) {
  return (
    <Link href={url} external variant="standalone" accessibilityLabel={`Open ${name}`}>
      Open
    </Link>
  );
}

function recordOf(vendor: VendorProfile): readonly FactRow[] {
  const { name, website, instagramHandle } = vendor;
  const outside = (url: string | null, what: string): ReactNode =>
    url ? <OpenOutside url={url} name={`${what} of ${name}`} /> : undefined;
  return [
    {
      key: "website",
      label: "Website",
      value: website?.replace(/^https:\/\/|\/$/g, "") ?? null,
      trailing: outside(website, "the website"),
    },
    {
      key: "instagram",
      label: "Instagram",
      value: instagramHandle ? `@${instagramHandle}` : null,
      trailing: outside(instagramHandle && instagramUrl(instagramHandle), "the Instagram page"),
    },
    { key: "gstin", label: "GST number", value: vendor.gstin, isCopied: true },
    {
      key: "since",
      label: "With us since",
      value: vendor.onboardedAt ? formatDay(vendor.onboardedAt) : null,
    },
  ];
}

/**
 * What everyone on the team reads of a vendor (TW-61): its own pages, its GST number and since when it is on the list.
 *
 *   <VendorAboutPanel vendor={vendor} />
 */
export function VendorAboutPanel({ vendor }: VendorOf) {
  return (
    <Panel title="About them" testID="vendor-record">
      <FactRows isNarrow items={recordOf(vendor)} />
    </Panel>
  );
}
