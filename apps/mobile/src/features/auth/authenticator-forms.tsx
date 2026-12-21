import { useState } from "react";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { colors } from "@ampm/tokens";
import { Button, copyText, Row, Stack, Text } from "@ampm/ui";

import { CodeForm } from "./staff-sign-in-forms";

interface EnrollFormProps {
  readonly secret: string;
  readonly otpauthUri: string;
  readonly onSubmit: (code: string) => void;
  readonly pending: boolean;
  readonly errorText: string | undefined;
}

/** Copies the text where the browser can (the clipboard is the web's), and says that it did. */
function CopyButton({ text, label }: { readonly text: string; readonly label: string }) {
  const [isCopied, setIsCopied] = useState(false);
  if (!copyText) return null;
  const copy = async (): Promise<void> => setIsCopied((await copyText?.(text)) ?? false);
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={isCopied ? "check" : "copy"}
      onPress={() => void copy()}
    >
      {isCopied ? "Copied" : label}
    </Button>
  );
}

/** The key to type when the phone can't scan: on the phone that holds the authenticator, for one. */
function SetupKey({ secret }: { readonly secret: string }) {
  return (
    <Stack gap={1.5} className="min-w-40 flex-1">
      <Text weight="extrabold">Can’t scan?</Text>
      <Text variant="bodySmall" tone="muted">
        Type this key instead
      </Text>
      <Text variant="data" selectable>
        {/* In fours, so it can be read across and wraps between groups; the copy has no spaces. */}
        {secret.replace(/(.{4})(?=.)/g, "$1 ")}
      </Text>
      <CopyButton text={secret} label="Copy it" />
    </Stack>
  );
}

/**
 * Adding the authenticator: the QR code to scan, the key to type when scanning is not possible, and the
 * first code to prove it works.
 */
export function EnrollForm({ secret, otpauthUri, ...form }: EnrollFormProps) {
  return (
    <Stack gap={5}>
      <Row gap={4.5} align="center" wrap>
        <View className="rounded bg-field p-3" testID="setup-qr">
          {/* Midnight on cream, as a reader needs it: dark on light, with a quiet edge. */}
          <QRCode
            value={otpauthUri}
            size={166}
            color={colors["field-ink"].dark}
            backgroundColor={colors.field.dark}
          />
        </View>
        <SetupKey secret={secret} />
      </Row>
      <CodeForm cta="Continue" {...form} />
    </Stack>
  );
}

interface SpareCodesFormProps {
  readonly codes: readonly string[];
  readonly onDone: () => void;
}

/**
 * The ten spare codes, shown once (D-142): each signs in once in place of the authenticator code, for a
 * lost or replaced phone. Nothing shows them again; an administrator can reset the authenticator.
 */
export function SpareCodesForm({ codes, onDone }: SpareCodesFormProps) {
  return (
    <Stack gap={5}>
      <View className="flex-row flex-wrap gap-2.5" testID="recovery-codes">
        {codes.map((code) => (
          <View key={code} className="w-5/12 grow items-center rounded bg-surface-elevated p-3">
            <Text variant="data" selectable>
              {code}
            </Text>
          </View>
        ))}
      </View>
      <CopyButton text={codes.join("\n")} label="Copy all ten" />
      <Button fullWidth size="lg" onPress={onDone}>
        I’ve saved them
      </Button>
    </Stack>
  );
}
