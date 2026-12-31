import { Global, Module } from "@nestjs/common";

import { AppLogger } from "../common/logger.service.js";
import { ENV, type Env } from "../env.js";
import { AV_SCANNER, StubAvScanner, type AvScanner } from "./av-scanner.js";
import { ClamAvScanner } from "./clamav-scanner.js";
import { IMAGE_PROCESSOR, SharpImageProcessor } from "./image.processor.js";
import { LocalStorageAdapter } from "./local.adapter.js";
import { SealedStorageAdapter } from "./sealed.adapter.js";
import { RESTRICTED_STORE, STORAGE_ADAPTER, type StorageAdapter } from "./storage.types.js";

/**
 * One storage adapter per provider behind one port (api.md); the environment picks it. `local` is the
 * dev/staging filesystem store (refused in production by env.ts); the S3 bucket + CDN arrives in feature
 * 6.4. Global so any module (media, documents) injects STORAGE_ADAPTER without importing. The antivirus
 * scanner every upload path shares is chosen here too, by AV_PROVIDER, and so is the image processor
 * (sharp), whose one queue media derivatives and document images share (D-187). The restricted store of identity
 * documents is apart from all of it, sealed under a key of its own, and absent where it is not set up (D-392).
 */
@Global()
@Module({
  providers: [
    {
      provide: STORAGE_ADAPTER,
      inject: [ENV],
      useFactory: (env: Env): StorageAdapter => {
        const { STORAGE_LOCAL_DIR: dir, MEDIA_SIGNING_SECRET: secret = "" } = env;
        if (env.STORAGE_PROVIDER === "local")
          return new LocalStorageAdapter(dir, secret, false, env.MEDIA_SIGNING_SECRET_BEFORE);
        throw new Error("the S3 storage adapter is wired in feature 6.4");
      },
    },
    {
      provide: RESTRICTED_STORE,
      inject: [ENV],
      useFactory: ({
        RESTRICTED_STORE_DIR: dir,
        RESTRICTED_STORE_KEY: key,
      }: Env): StorageAdapter | null =>
        dir && key
          ? new SealedStorageAdapter(
              new LocalStorageAdapter(dir, "", true),
              Buffer.from(key, "base64"),
            )
          : null,
    },
    {
      provide: AV_SCANNER,
      inject: [ENV, AppLogger],
      useFactory: (env: Env, logger: AppLogger): AvScanner => {
        if (env.AV_PROVIDER === "stub") return new StubAvScanner();
        // env.ts requires the host with clamav; never fall back to the stub if that ever slips.
        if (!env.CLAMAV_HOST) throw new Error("AV_PROVIDER=clamav needs CLAMAV_HOST");
        const options = {
          host: env.CLAMAV_HOST,
          port: env.CLAMAV_PORT,
          timeoutMs: env.CLAMAV_TIMEOUT_MS,
        };
        return new ClamAvScanner(options, logger);
      },
    },
    { provide: IMAGE_PROCESSOR, useClass: SharpImageProcessor },
  ],
  exports: [STORAGE_ADAPTER, RESTRICTED_STORE, AV_SCANNER, IMAGE_PROCESSOR],
})
export class StorageModule {}
