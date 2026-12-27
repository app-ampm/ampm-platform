import { Inject, Injectable, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import { providerKeySet, type ProviderKeySet } from "@ampm/core";
import { z } from "zod";

import { ENV, loadEnv, loadEnvWith, type Env } from "../../env.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../identity/sign-in-keys.js";
import { AppLogger } from "../logger.service.js";
import { serverValues, settingsOf, type KeyValues } from "./provider-key-settings.js";
import { ProviderKeysRepository, type ProviderKeyRow } from "./provider-keys.repository.js";

/** How long a change takes to reach the other processes, the worker above all. */
const LOOK_EVERY_MS = 15_000;

const keyValues = z.record(z.string(), z.string().nullable());

/** What holds for one set now, and where it comes from. */
export interface HeldKeys {
  readonly source: "portal" | "server" | "none";
  /** Null when there is none, and when what was pasted can't be opened. */
  readonly values: KeyValues | null;
  readonly row: ProviderKeyRow | null;
}

/** The rows, as far as it matters whether they changed. */
const signature = (rows: readonly ProviderKeyRow[]) =>
  rows.map(({ setKey, updatedAt }) => `${setKey}@${updatedAt.toISOString()}`).join(" ");

/**
 * The keys a Super Admin pasted (D-436), laid over the settings this process started with. They are read at start, a few
 * times a minute after that, and at once where one was saved; the settings (`ENV`) then hold the new values, in place, so
 * whoever reads them at the moment of use needs nothing more, and a provider's client is made again (`rebuiltOnChange`).
 * A set that can't be opened, or that breaks a rule of env.ts, leaves the server's own values as they are and is logged by
 * name. No value is ever logged.
 */
@Injectable()
export class ProviderKeysStore implements OnModuleInit, OnApplicationShutdown {
  private seen = "";
  private rows: readonly ProviderKeyRow[] = [];
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    private readonly repo: ProviderKeysRepository,
    private readonly logger: AppLogger,
  ) {}

  /** Before anything is sent or paid: a start that can't read them fails, as one without a database does. */
  async onModuleInit(): Promise<void> {
    await this.refresh();
    this.timer = setInterval(() => void this.look(), LOOK_EVERY_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /** Reads them again, and lays them over the settings when one changed. */
  async refresh(): Promise<void> {
    const rows = await this.repo.all();
    const now = signature(rows);
    if (now === this.seen) return;
    this.rows = rows;
    this.seen = now;
    this.layOver();
  }

  /** What holds for a set. */
  held(set: ProviderKeySet): HeldKeys {
    const row = this.rows.find(({ setKey }) => setKey === set) ?? null;
    if (row) return { source: "portal", values: this.open(row), row };
    const values = serverValues(set, loadEnv());
    return { source: values ? "server" : "none", values, row: null };
  }

  /** The settings with this set's new values, and every other set as it is; throws where a rule of env.ts is broken. */
  settingsWith(set: ProviderKeySet, values: KeyValues): Env {
    return loadEnvWith({ ...this.settings(set), ...settingsOf(set, values) });
  }

  seal(values: KeyValues): string {
    return this.keys.providerKeys.seal(JSON.stringify(values));
  }

  private async look(): Promise<void> {
    try {
      await this.refresh();
    } catch {
      this.logger.warn("provider_keys.look_failed", {});
    }
  }

  private layOver(): void {
    let next: Env;
    try {
      next = loadEnvWith(this.settings());
    } catch {
      this.logger.error("provider_keys.refused", { sets: this.rows.map(({ setKey }) => setKey) });
      return;
    }
    for (const name of Object.keys(this.env)) {
      if (!(name in next)) Reflect.deleteProperty(this.env, name);
    }
    Object.assign(this.env, next);
    this.logger.info("provider_keys.applied", { sets: this.rows.map(({ setKey }) => setKey) });
  }

  /** The settings of every saved set that can be opened, one of them left out when asked. */
  private settings(without?: ProviderKeySet): Readonly<Record<string, string | undefined>> {
    return Object.assign(
      {},
      ...this.rows.map((row) => {
        const set = providerKeySet.safeParse(row.setKey);
        const values = set.success && set.data !== without ? this.open(row) : null;
        return set.success && values ? settingsOf(set.data, values) : {};
      }),
    );
  }

  private open(row: ProviderKeyRow): KeyValues | null {
    try {
      return keyValues.parse(JSON.parse(this.keys.providerKeys.open(row.sealed)));
    } catch {
      this.logger.error("provider_keys.unreadable", { set: row.setKey });
      return null;
    }
  }
}
