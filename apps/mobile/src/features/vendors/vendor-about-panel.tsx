import type { ReactNode } from "react";

import { formatDay, type VendorProfile } from "@ampm/core";
import { Link, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { vendorWork } from "./vendors.format";

const instagramUrl = (handle: string): string => `https://www.instagram.com/${handle}/`;

function OpenOutside({ url, name }: { readonly url: string; readonly name: string }) {
  return (
    <Link href={url} external variant="standalone" accessibilityLabel={`Open ${name}`}>
      Open
    </Link>
  );
}

function factsOf(vendor: VendorProfile): readonly FactRow[] {
  const { name, website, instagramHandle } = vendor;
  const outside = (url: string | null, what: string): ReactNode =>
    url ? <OpenOutside url={url} name={`${what} of ${name}`} /> : undefined;
  return [
    { key: "work", label: "What they do", value: vendorWork(vendor) },
    { key: "city", label: "Based in", value: vendor.baseCity },
    { key: "area", label: "Travels to", value: vendor.serviceArea },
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
 * What everyone on the team reads of a vendor (TW-61): AMPM's words for families, what it does and where, its own
 * pages and its GST number.
 *
 *   <VendorAboutPanel vendor={vendor} />
 */
export function VendorAboutPanel({ vendor }: { readonly vendor: VendorProfile }) {
  return (
    <Panel title="About them" testID="vendor-about">
      {vendor.descriptionClient ? (
        <Text>{vendor.descriptionClient}</Text>
      ) : (
        <Text tone="muted">No words for families yet.</Text>
      )}
      <FactRows items={factsOf(vendor)} />
    </Panel>
  );
}
