import type { Env } from "../env.js";
import { KeyRing } from "./key-ring.js";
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
 * Every one of them is a ring (D-480): the key in use, and those before it while they are at hand. What a new purpose signs
 * or seals and keeps for longer than a day needs its place in `SealAgain`, or a changed key leaves it behind.
 *
 *   const keys = signInKeysFor(env); // keys.tokens.mint(subject, { email })
 */
export interface SignInKeys {
  readonly tokens: LocalIdentityAdapter;
  readonly box: SecretBox;
  readonly recoveryKey: KeyRing;
  /** HMACs the clients' one-time sign-in codes at rest (D-147); derived like the recovery-code key. */
  readonly otpKey: KeyRing;
  /**
   * HMACs a hotel-form code at rest, bound to its challenge (D-189 §2):
   * `hashOneTimeCode(challengeId, code, keys.hotelFormCode)`. HKDF label `ampm/hotel-form-code`.
   */
  readonly hotelFormCode: KeyRing;
  /**
   * HMACs a hotel-form mobile into its `destination_hash` (D-189 §1), the key of the per-mobile limits and
   * lookups: `hashDestination(e164, keys.hotelFormAddress)`. HKDF label `ampm/hotel-form-address`.
   */
  readonly hotelFormAddress: KeyRing;
  /**
   * Works out a guest link's secret from its id, so the team can be shown a link again while only its hash is stored
   * (D-364): `guestLinkSecret(id, keys.guestLinks)`. HKDF label `ampm/guest-links`.
   */
  readonly guestLinks: KeyRing;
  /**
   * HMACs the code of a demo asked for on the website at rest, bound to its request (D-442):
   * `hashOneTimeCode(requestId, code, keys.demoRequestCode)`. HKDF label `ampm/demo-request-code`.
   */
  readonly demoRequestCode: KeyRing;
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

type EncryptionKeyEnv =
  "AUTH_ENCRYPTION_KEY" | "AUTH_ENCRYPTION_KEY_NUMBER" | "AUTH_ENCRYPTION_KEYS_BEFORE";

export type SignInKeysEnv = Pick<
  Env,
  "IDENTITY_PROVIDER" | "IDENTITY_LOCAL_SECRET" | "AUTH_TOKEN_SECRET" | "AUTH_ENCRYPTION_KEY"
> &
  Partial<Pick<Env, "AUTH_TOKEN_SECRET_BEFORE" | EncryptionKeyEnv>>;

/** The secret everything is derived from, with the ones before it, each as it stands in the settings. */
interface NumberedSecret {
  readonly number: number;
  readonly secret: string;
}

export function signInKeysFor(env: SignInKeysEnv): SignInKeys {
  if (env.IDENTITY_PROVIDER !== "ampm") {
    const secret = env.IDENTITY_LOCAL_SECRET;
    if (!secret)
      throw new Error("IDENTITY_LOCAL_SECRET is required for the local identity provider");
    const authenticator = (from: string) => deriveKey(from, "ampm/totp-secrets");
    return keysFrom(new LocalIdentityAdapter(secret), [{ number: 1, secret }], authenticator);
  }
  if (!env.AUTH_TOKEN_SECRET || !env.AUTH_ENCRYPTION_KEY) {
    throw new Error("AUTH_TOKEN_SECRET and AUTH_ENCRYPTION_KEY are required for ampm sign-in");
  }
  const tokens = new LocalIdentityAdapter(env.AUTH_TOKEN_SECRET, {
    issuer: AMPM_ISSUER,
    provider: "ampm",
    secretBefore: env.AUTH_TOKEN_SECRET_BEFORE,
  });
  const inUse = { number: env.AUTH_ENCRYPTION_KEY_NUMBER ?? 1, secret: env.AUTH_ENCRYPTION_KEY };
  const before = (env.AUTH_ENCRYPTION_KEYS_BEFORE ?? []).map(({ number, key }) => ({
    number,
    secret: key,
  }));
  return keysFrom(tokens, [inUse, ...before], keyFromBase64);
}

/** The keys of each purpose, out of the secret in use (the first) and the ones before it. */
function keysFrom(
  tokens: LocalIdentityAdapter,
  [inUse, ...before]: readonly [NumberedSecret, ...NumberedSecret[]],
  authenticatorKey: (secret: string) => Buffer,
): SignInKeys {
  const ringOf = (make: (secret: string) => Buffer) => {
    const keyed = ({ number, secret }: NumberedSecret) => ({ number, key: make(secret) });
    return new KeyRing(keyed(inUse), before.map(keyed));
  };
  const ring = (label: string) => ringOf((secret) => deriveKey(secret, label));
  return {
    tokens,
    box: new SecretBox(ringOf(authenticatorKey)),
    recoveryKey: ring("ampm/recovery-codes"),
    otpKey: ring("ampm/client-otp"),
    hotelFormCode: ring(HOTEL_FORM_CODE_LABEL),
    hotelFormAddress: ring(HOTEL_FORM_ADDRESS_LABEL),
    guestLinks: ring(GUEST_LINKS_LABEL),
    demoRequestCode: ring(DEMO_REQUEST_CODE_LABEL),
    guestCodes: new SecretBox(ring(GUEST_CODES_LABEL)),
    providerKeys: new SecretBox(ring(PROVIDER_KEYS_LABEL)),
    sentWords: new SecretBox(ring(SENT_WORDS_LABEL)),
  };
}
