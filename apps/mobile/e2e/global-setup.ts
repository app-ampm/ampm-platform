import { call, mintTokens } from "./support/local-copy";

const FLAGS = "/admin/configurations/feature.flags";
const ON = { weddings: true, guests: true, wedding_day: true, team_look: true };

interface Listed {
  readonly items: readonly { readonly id: string; readonly name?: string }[];
}

/** Accepts the privacy notice and the terms, which stand before every page until somebody has. */
async function acceptTerms(token: string): Promise<void> {
  const asked = await call(token, "/me/legal-consent");
  const { privacyVersion, termsVersion } = asked as Record<
    "privacyVersion" | "termsVersion",
    string
  >;
  const body = { privacyVersion, termsVersion };
  await call(token, "/me/legal-consent", { method: "POST", body });
}

/**
 * Before the run: everybody's token, every part of the portal switched on, and the records whose pages are looked at,
 * handed to the tests through the environment. After it, the switches as they were.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const tokens = mintTokens();
  const before = (await call(tokens.admin, FLAGS)) as { value: object };
  const setFlags = (value: object) => call(tokens.admin, FLAGS, { method: "PUT", body: { value } });
  await setFlags({ ...before.value, ...ON });
  await Promise.all(
    Object.entries(tokens).map(([person, token]) => person !== "newcomer" && acceptTerms(token)),
  );
  const first = async (address: string): Promise<string> => {
    const { items } = (await call(tokens.admin, address)) as Listed;
    if (!items[0]) throw new Error(`${address} is empty: run pnpm --filter api db:seed`);
    return items[0].id;
  };
  process.env["PORTAL_E2E_TOKENS"] = JSON.stringify(tokens);
  process.env["PORTAL_E2E_RECORDS"] = JSON.stringify({
    wedding: await first("/projects-admin/weddings"),
    hotel: await first("/hotels-admin/hotels"),
    enquiry: await first("/consultancy-admin/enquiries"),
    lead: await first("/crm/leads"),
  });
  return async () => {
    await setFlags(before.value);
  };
}
