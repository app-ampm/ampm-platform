import { Global, Module } from "@nestjs/common";

import { IdentityModule } from "../../identity/identity.module.js";
import { ProviderKeysRepository } from "./provider-keys.repository.js";
import { ProviderKeysStore } from "./provider-keys.store.js";

/**
 * The providers' keys that were pasted on the Developer page (D-436), laid over the settings of this process. Global, as
 * the settings are: it owns `provider_key_sets`, and the Developer page (modules/developer) is the only one that writes.
 */
@Global()
@Module({
  imports: [IdentityModule],
  providers: [ProviderKeysRepository, ProviderKeysStore],
  exports: [ProviderKeysRepository, ProviderKeysStore],
})
export class ProviderKeysModule {}
