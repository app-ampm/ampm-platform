import { PrismaPg } from "@prisma/adapter-pg";

import { loadEnv } from "./env.js";
import { PrismaClient } from "./generated/prisma/client.js";
import { signInKeysFor } from "./identity/sign-in-keys.js";
import { keysStandingWords } from "./modules/admin/key-change/keys-standing.words.js";
import { SealAgain } from "./modules/admin/key-change/seal-again.js";
import { SealedRowsRepository } from "./modules/admin/key-change/sealed-rows.repository.js";

/*
 * After the encryption key was changed (infra/runbooks/secrets.md, D-480): seals again at once what the key before it had
 * sealed, instead of tonight, and says what still needs an older key.
 *
 *   docker exec <the api's container> node dist/seal-again.js
 *
 * It can run as often as one likes. It prints numbers, never a value, and ends with 1 when something can't be opened.
 */
const env = loadEnv();
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
try {
  const standing = await new SealAgain(new SealedRowsRepository(prisma), signInKeysFor(env)).run();
  process.stdout.write(keysStandingWords(standing));
  if (standing.unreadable > 0) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
