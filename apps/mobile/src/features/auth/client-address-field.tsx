import { Button, Input, PhoneInput, Stack } from "@ampm/ui";

import type { ClientAddress } from "./use-client-address";

export interface ClientAddressFieldProps {
  readonly address: ClientAddress;
  /** Under the field: what to correct, or the API's refusal ("Too many codes for this number…"). */
  readonly errorText: string | undefined;
  /** The keyboard's return key: send the code. */
  readonly onSubmitEditing: () => void;
}

/**
 * The mobile, with its country's code, or the email a client signs in with, and the way over to the other one
 * (AUTH-06, D-442). What was typed in either stays.
 *
 *   <ClientAddressField address={signIn.address} errorText={signIn.formError} onSubmitEditing={signIn.sendCode} />
 */
export function ClientAddressField({ address, ...field }: ClientAddressFieldProps) {
  const isPhone = address.kind === "phone";
  return (
    <Stack gap={1}>
      {isPhone ? (
        <PhoneInput
          key="phone"
          label="Mobile number"
          size="lg"
          value={address.phone}
          onChange={address.setPhone}
          placeholder="e.g. 98765 43210"
          testID="sign-in-mobile"
          {...field}
        />
      ) : (
        <Input
          key="email"
          label="Email"
          size="lg"
          value={address.email}
          onChangeText={address.setEmail}
          placeholder="e.g. name@example.com"
          leadingIcon="mail"
          keyboardType="email-address"
          autoComplete="email"
          testID="sign-in-email"
          {...field}
        />
      )}
      <Button variant="link" size="sm" className="self-start" onPress={address.switchKind}>
        {isPhone ? "Use my email instead" : "Use my mobile instead"}
      </Button>
    </Stack>
  );
}
