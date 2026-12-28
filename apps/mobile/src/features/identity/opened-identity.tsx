import { useState } from "react";
import { Linking } from "react-native";

import { formatDay, type OpenedIdentityDocument } from "@ampm/core";
import { Button, Image, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { usePrivateScreen } from "@/lib/private-screen";

export interface OpenedIdentityProps {
  readonly opened: OpenedIdentityDocument;
  /** Whose it is and what: "Meera Kapoor: Passport". */
  readonly alt: string;
}

/** The picture itself. Its link works once, so one that did not load is opened again from the list. */
function Picture({ uri, alt }: { readonly uri: string; readonly alt: string }) {
  const [hasFailed, setFailed] = useState(false);
  if (hasFailed) {
    return <Text>The picture didn’t load. Close this and open it again.</Text>;
  }
  return (
    <Image
      source={{ uri }}
      alt={alt}
      // Never kept on the phone or in the browser's store.
      cachePolicy="none"
      contentFit="contain"
      radius="lg"
      className="h-96 w-full"
      onError={() => setFailed(true)}
      testID="identity-picture"
    />
  );
}

/** A PDF opens in a tab of its own, once. */
function OpenPages({ url }: { readonly url: string }) {
  const [isUsed, setUsed] = useState(false);
  if (isUsed) return <Text>It opens once. To see it again, close this and open it again.</Text>;
  return (
    <Button
      fullWidth
      icon="external-link"
      onPress={() => {
        setUsed(true);
        void Linking.openURL(url);
      }}
      testID="identity-pages"
    >
      See the file
    </Button>
  );
}

/**
 * An identity document once it is open: its picture, or the way to its PDF, and what AMPM keeps of it. A phone takes no
 * picture of the screen while it is shown.
 *
 *   <OpenedIdentity opened={opened} alt="Meera Kapoor: Passport" />
 */
export function OpenedIdentity({ opened, alt }: OpenedIdentityProps) {
  usePrivateScreen();
  const { reference, issuingCountry, expiresOn, isPicture, link } = opened;
  return (
    <Stack gap={4} testID="identity-opened">
      {isPicture ? <Picture uri={link.url} alt={alt} /> : null}
      <FactRows
        items={[
          { key: "reference", label: "Number", value: `Ends in ${reference}` },
          ...(issuingCountry ? [{ key: "country", label: "From", value: issuingCountry }] : []),
          ...(expiresOn
            ? [{ key: "expires", label: "Valid until", value: formatDay(expiresOn) }]
            : []),
        ]}
      />
      {isPicture ? null : <OpenPages url={link.url} />}
    </Stack>
  );
}
