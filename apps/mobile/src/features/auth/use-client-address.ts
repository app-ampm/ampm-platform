import { useState } from "react";

import {
  clientCodeRequest,
  formatPhone,
  HOME_COUNTRY,
  phoneOf,
  type ClientCodeRequest,
  type TypedPhone,
} from "@ampm/core";

/** What a client signs in with: the mobile or the email AMPM has on file (D-442). */
export type AddressKind = "phone" | "email";

const INVALID_EMAIL = "Enter your email, like name@example.com";
const INVALID_MOBILE = "Enter a 10-digit mobile number";
const INVALID_MOBILE_ABROAD = "Enter your whole mobile number";

/** The address form as the sign-in screen reads it. */
export interface ClientAddress {
  readonly kind: AddressKind;
  readonly phone: TypedPhone;
  readonly setPhone: (value: TypedPhone) => void;
  readonly email: string;
  readonly setEmail: (value: string) => void;
  /** Goes over to the other one, keeping what was typed in both. */
  readonly switchKind: () => void;
  /** Something has been typed to send. */
  readonly hasText: boolean;
  /** What to correct, once Send found that it is no address. */
  readonly invalid: string | undefined;
  /** What to type when an address is refused, whoever refuses it. */
  readonly invalidWords: string;
  /** The address as it is sent, or undefined, with `invalid` said, when it is none. */
  readonly read: () => ClientCodeRequest | undefined;
}

/**
 * The mobile, from any country, or the email a client signs in with. Whatever is typed clears what was said about the
 * last try; `onEdit` lets the screen clear the API's refusal with it.
 *
 *   const address = useClientAddress(() => request.reset());
 *   const typed = address.read(); // { phone: "+919876543210" } or { email: "cara@example.com" }
 */
export function useClientAddress(onEdit: () => void): ClientAddress {
  const [kind, setKind] = useState<AddressKind>("phone");
  const [phone, setPhone] = useState<TypedPhone>({ country: HOME_COUNTRY, number: "" });
  const [email, setEmail] = useState("");
  const [isInvalid, setInvalid] = useState(false);
  const edited = <T>(change: (value: T) => void) => {
    return (value: T): void => {
      change(value);
      setInvalid(false);
      onEdit();
    };
  };
  const typed = kind === "phone" ? phone.number : email;
  const mobileWords = phone.country === HOME_COUNTRY ? INVALID_MOBILE : INVALID_MOBILE_ABROAD;
  const invalidWords = kind === "phone" ? mobileWords : INVALID_EMAIL;
  return {
    kind,
    phone,
    setPhone: edited(setPhone),
    email,
    setEmail: edited(setEmail),
    switchKind: () => edited(setKind)(kind === "phone" ? "email" : "phone"),
    hasText: typed.trim().length > 0,
    invalid: isInvalid ? invalidWords : undefined,
    invalidWords,
    read: () => {
      const address =
        kind === "phone" ? { phone: phoneOf(phone.country, phone.number) } : { email };
      const parsed = clientCodeRequest.safeParse(address);
      setInvalid(!parsed.success);
      return parsed.data;
    },
  };
}

/**
 * An address as it is shown: "+91 98765 43210", or the email.
 *
 * @example
 * shownAddress({ phone: "+447911123456" }); // "+44 7911123456"
 */
export function shownAddress({ phone, email }: ClientCodeRequest): string {
  return phone ? formatPhone(phone) : (email ?? "");
}
