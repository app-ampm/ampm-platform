import type { Env } from "../env.js";
import { AMPM_ISSUER, LocalIdentityAdapter } from "./local.adapter.js";
import { deriveKey, keyFromBase64, SecretBox } from "./secret-box.js";

/**
 * What AMPM's own sign-in (D-142) signs and seals with: the token signer whose tokens the identity
 * adapter accepts, the box that encrypts authenticator secrets at rest, and the keys that HMAC the
 * recovery codes, the clients' codes, the demo form's, the hotel form's codes and mobiles and the guests' links (each derived from the
 * encryption key under its own label, so it needs no secret of its own). Production (`ampm`) uses
 * its two dedicated secrets; the development provider derives both from its local secret, so the real
 * flow also runs on the test stack and in the tests. env.ts refuses either provider without its secrets,
 * so the throws below only narrow the types.
 *
 *   const keys = signInKeysFor(env); // keys.tokens.mint(subject, { email })
 */
export interface SignInKeys {
  readonly tokens: LocalIdentityAdapter;
  readonly box: SecretBox;
  readonly recoveryKey: Buffer;
  /** HMACs the clients' one-time sign-in codes at rest (D-147); derived like the recovery-code key. */
  readonly otpKey: Buffer;
  /**
   * HMACs a hotel-form code at rest, bound to its challenge (D-189 §2):
   * `hashOneTimeCode(challengeId, code, keys.hotelFormCode)`. HKDF label `ampm/hotel-form-code`.
   */
  readonly hotelFormCode: Buffer;
  /**
   * HMACs a hotel-form mobile into its `destination_hash` (D-189 §1), the key of the per-mobile limits and
   * lookups: `hashDestination(e164, keys.hotelFormAddress)`. HKDF label `ampm/hotel-form-address`.
   */
  readonly hotelFormAddress: Buffer;
  /**
   * Works out a guest link's secret from its id, so the team can be shown a link again while only its hash is stored
   * (D-364): `guestLinkSecret(id, keys.guestLinks)`. HKDF label `ampm/guest-links`.
   */
  readonly guestLinks: Buffer;
  /**
   * HMACs the code of a demo asked for on the website at rest, bound to its request (D-442):
   * `hashOneTimeCode(requestId, code, keys.demoRequestCode)`. HKDF label `ampm/demo-request-code`.
   */
  readonly demoRequestCode: Buffer;
  /** Seals what a code sent to a guest is for, which their page holds meanwhile (`RsvpCodes`). HKDF label `ampm/guest-codes`. */
  readonly guestCodes: SecretBox;
  /** Seals the providers' keys pasted on the Developer page (D-436). HKDF label `ampm/provider-keys`. */
  readonly providerKeys: SecretBox;
  /** Seals the words of a WhatsApp message until Meta says what became of it (D-439). HKDF label `ampm/sent-words`. */
  readonly sentWords: SecretBox;
}

/** The hotel form's HKDF labels (D-189 §2), one per purpose. */
const HOTEL_FORM_CODE_LABEL = "ampm/hotel-form-code";
const HOTEL_FORM_ADDRESS_LABEL = "ampm/hotel-form-address";
const GUEST_LINKS_LABEL = "ampm/guest-links";
const DEMO_REQUEST_CODE_LABEL = "ampm/demo-request-code";
const GUEST_CODES_LABEL = "ampm/guest-codes";
const PROVIDER_KEYS_LABEL = "ampm/provider-keys";
const SENT_WORDS_LABEL = "ampm/sent-words";

export const SIGN_IN_KEYS = Symbol("SIGN_IN_KEYS");

export type SignInKeysEnv = Pick<
  Env,
  "IDENTITY_PROVIDER" | "IDENTITY_LOCAL_SECRET" | "AUTH_TOKEN_SECRET" | "AUTH_ENCRYPTION_KEY"
>;

export function signInKeysFor(env: SignInKeysEnv): SignInKeys {
  if (env.IDENTITY_PROVIDER === "ampm") {
    if (!env.AUTH_TOKEN_SECRET || !env.AUTH_ENCRYPTION_KEY) {
      throw new Error("AUTH_TOKEN_SECRET and AUTH_ENCRYPTION_KEY are required for ampm sign-in");
    }
    return {
      tokens: new LocalIdentityAdapter(env.AUTH_TOKEN_SECRET, {
        issuer: AMPM_ISSUER,
        provider: "ampm",
      }),
      box: new SecretBox(keyFromBase64(env.AUTH_ENCRYPTION_KEY)),
      recoveryKey: deriveKey(env.AUTH_ENCRYPTION_KEY, "ampm/recovery-codes"),
      otpKey: deriveKey(env.AUTH_ENCRYPTION_KEY, "ampm/client-otp"),
      hotelFormCode: deriveKey(env.AUTH_ENCRYPTION_KEY, HOTEL_FORM_CODE_LABEL),
      hotelFormAddress: deriveKey(env.AUTH_ENCRYPTION_KEY, HOTEL_FORM_ADDRESS_LABEL),
      guestLinks: deriveKey(env.AUTH_ENCRYPTION_KEY, GUEST_LINKS_LABEL),
      demoRequestCode: deriveKey(env.AUTH_ENCRYPTION_KEY, DEMO_REQUEST_CODE_LABEL),
      guestCodes: new SecretBox(deriveKey(env.AUTH_ENCRYPTION_KEY, GUEST_CODES_LABEL)),
      providerKeys: new SecretBox(deriveKey(env.AUTH_ENCRYPTION_KEY, PROVIDER_KEYS_LABEL)),
      sentWords: new SecretBox(deriveKey(env.AUTH_ENCRYPTION_KEY, SENT_WORDS_LABEL)),
    };
  }
  if (!env.IDENTITY_LOCAL_SECRET) {
    throw new Error("IDENTITY_LOCAL_SECRET is required for the local identity provider");
  }
  return {
    tokens: new LocalIdentityAdapter(env.IDENTITY_LOCAL_SECRET),
    box: new SecretBox(deriveKey(env.IDENTITY_LOCAL_SECRET, "ampm/totp-secrets")),
    recoveryKey: deriveKey(env.IDENTITY_LOCAL_SECRET, "ampm/recovery-codes"),
    otpKey: deriveKey(env.IDENTITY_LOCAL_SECRET, "ampm/client-otp"),
    hotelFormCode: deriveKey(env.IDENTITY_LOCAL_SECRET, HOTEL_FORM_CODE_LABEL),
    hotelFormAddress: deriveKey(env.IDENTITY_LOCAL_SECRET, HOTEL_FORM_ADDRESS_LABEL),
    guestLinks: deriveKey(env.IDENTITY_LOCAL_SECRET, GUEST_LINKS_LABEL),
    demoRequestCode: deriveKey(env.IDENTITY_LOCAL_SECRET, DEMO_REQUEST_CODE_LABEL),
    guestCodes: new SecretBox(deriveKey(env.IDENTITY_LOCAL_SECRET, GUEST_CODES_LABEL)),
    providerKeys: new SecretBox(deriveKey(env.IDENTITY_LOCAL_SECRET, PROVIDER_KEYS_LABEL)),
    sentWords: new SecretBox(deriveKey(env.IDENTITY_LOCAL_SECRET, SENT_WORDS_LABEL)),
  };
}
