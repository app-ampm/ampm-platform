import { useState } from "react";
import { Pressable, View } from "react-native";

import { dialCodeOf, readTypedPhone, type TypedPhone } from "@ampm/core";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Icon } from "../icon";
import { Input, type InputProps } from "../input";
import { fieldDividerStyles, fieldPrefixTextStyles } from "../input/input.styles";
import { Text } from "../text";
import { COUNTRIES } from "./countries";
import type { CountrySheet } from "./country-sheet";
import { fetchCountrySheet } from "./fetch-country-sheet";

export interface PhoneInputProps extends Omit<
  InputProps,
  "value" | "onChangeText" | "onChange" | "prefix" | "leading" | "leadingIcon" | "look"
> {
  /** The country beside the number, and the number as typed. */
  readonly value: TypedPhone;
  readonly onChange: (value: TypedPhone) => void;
}

interface CountryButtonProps {
  readonly country: string;
  readonly isOpen: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string | undefined;
}

/** "+91" with its chevron and the rule after it: opens the list of countries. */
function CountryButton({ country, isOpen, disabled, onPress, testID }: CountryButtonProps) {
  const chosen = COUNTRIES.find(({ value }) => value === country)?.label ?? country;
  return (
    <View className="flex-row items-center gap-3 self-stretch">
      <Pressable
        onPress={onPress}
        disabled={disabled}
        className={cn(
          "min-h-touch min-w-touch flex-row items-center gap-1 self-stretch rounded-sm",
          focusRingStyles,
        )}
        accessibilityRole="button"
        accessibilityLabel={`${uiCopy.phoneInput.country}: ${chosen}`}
        accessibilityState={{ disabled }}
        // aria-*, not accessibilityState, which react-native-web drops: a browser must hear it too.
        aria-expanded={isOpen}
        testID={testID}
      >
        <Text
          variant="body"
          tone="inherit"
          className={cn(fieldPrefixTextStyles, disabled && "text-muted")}
        >
          {`+${dialCodeOf(country)}`}
        </Text>
        <Icon name="chevron-down" size="sm" tone={disabled ? "muted" : "onFieldMuted"} />
      </Pressable>
      <View className={cn(fieldDividerStyles, "my-3")} />
    </View>
  );
}

/** The list of countries: whether it is open, and the sheet once it is here. A list that doesn't come leaves it shut. */
function useCountries() {
  const [isOpen, setOpen] = useState(false);
  const [Countries, setCountries] = useState<typeof CountrySheet | null>(null);
  const close = (): void => setOpen(false);
  const open = (): void => {
    setOpen(true);
    if (!Countries) void fetchCountrySheet().then((sheet) => setCountries(() => sheet), close);
  };
  return { isOpen, open, close, Countries };
}

/**
 * A phone number from any country (D-442): the country's code, which opens a list to search, then the number, in one
 * field. It starts on the country it is given (`HOME_COUNTRY` for India); a number the phone fills in or somebody pastes
 * with its code moves the field to that country. `phoneOf` from @ampm/core makes the number that is sent, and the schema
 * checks it. Label, help and error are Input's.
 *
 *   const [mobile, setMobile] = useState<TypedPhone>({ country: HOME_COUNTRY, number: "" });
 *   <PhoneInput label="Mobile" value={mobile} onChange={setMobile} errorText={error} />
 */
export function PhoneInput({ value, onChange, disabled = false, ...input }: PhoneInputProps) {
  const { isOpen, open, close, Countries } = useCountries();
  const { country, number } = value;
  const { testID } = input;
  const listID = testID ? `${testID}-country` : undefined;
  const choose = (next: string): void => {
    onChange({ country: next, number });
    close();
  };
  return (
    <>
      <Input
        keyboardType="phone-pad"
        autoComplete="tel"
        {...input}
        disabled={disabled}
        value={number}
        onChangeText={(typed) => onChange(readTypedPhone(country, typed))}
        leading={
          <CountryButton {...{ country, isOpen, disabled }} onPress={open} testID={listID} />
        }
      />
      {Countries ? (
        <Countries
          open={isOpen}
          country={country}
          onChoose={choose}
          onClose={close}
          testID={listID}
        />
      ) : null}
    </>
  );
}
