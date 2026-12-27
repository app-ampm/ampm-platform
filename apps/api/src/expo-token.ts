import { PrismaPg } from "@prisma/adapter-pg";

import { settingsOf } from "./common/provider-keys/provider-key-settings.js";
import { loadEnv } from "./env.js";
import { PrismaClient } from "./generated/prisma/client.js";
import { signInKeysFor } from "./identity/sign-in-keys.js";

/*
 * Hands the key of Expo to the update helper on the same server (deploy/update_helper/jobs.py, D-437), which sends an
 * update to the phones with it: the one pasted on the Developer page, or the server's own.
 *
 *   docker exec <the api's container> node dist/expo-token.js
 *
 * It takes who may use Docker on the server, and they may read the settings of every container anyway. No other key can be
 * asked for.
 */
const env = loadEnv();
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
try {
  const row = await prisma.providerKeySet.findUnique({
    where: { setKey: "expo" },
    select: { sealed: true },
  });
  const saved = row ? JSON.parse(signInKeysFor(env).providerKeys.open(row.sealed)) : null;
  const token = saved ? settingsOf("expo", saved)["EXPO_ACCESS_TOKEN"] : env.EXPO_ACCESS_TOKEN;
  process.stdout.write(token ?? "");
} finally {
  await prisma.$disconnect();
}
