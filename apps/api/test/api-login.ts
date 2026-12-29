import { Client } from "pg";

/** The API's own sign-in to the test database: a member of `ampm_app`, as on the server. Synthetic, and only ever local. */
const LOGIN = { user: "ampm_e2e_api", password: "synthetic-only" } as const;

/** The same database, signed in to as the API. */
export function asApi(ownerUrl: string): string {
  const url = new URL(ownerUrl);
  url.username = LOGIN.user;
  url.password = LOGIN.password;
  return url.href;
}

/** Makes that sign-in, unless another run on this server has. */
export async function makeApiLogin(ownerUrl: string): Promise<void> {
  const owner = new Client({ connectionString: ownerUrl });
  await owner.connect();
  try {
    await owner.query(`DO $$ BEGIN
      CREATE ROLE ${LOGIN.user} LOGIN PASSWORD '${LOGIN.password}' IN ROLE ampm_app;
    EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
    END $$`);
  } finally {
    await owner.end();
  }
}
