import { monitorEventLoopDelay } from "node:perf_hooks";

import { Injectable } from "@nestjs/common";

import type { MetricFamily } from "./metrics.format.js";

/** How often the event loop is asked whether it is late, in milliseconds. */
const LOOK_EVERY_MS = 20;

/**
 * How this process is doing (D-471): its memory, the processor's time it used, how long it runs, and how late its event
 * loop was since it was last asked. A loop that is late holds up every request at once, whichever one keeps it busy.
 */
@Injectable()
export class ProcessFigures {
  /** Started when it is first asked, so that a process whose metrics nobody reads measures nothing. */
  private delay: ReturnType<typeof monitorEventLoopDelay> | null = null;

  read(): MetricFamily[] {
    const { rss, heapUsed } = process.memoryUsage();
    const { user, system } = process.cpuUsage();
    const gauge = (name: string, help: string, value: number): MetricFamily => ({
      name: `ampm_process_${name}`,
      type: "gauge",
      help,
      value,
    });
    return [
      gauge("memory_bytes", "Memory the process holds, in bytes.", rss),
      gauge("heap_bytes", "Memory its own objects take, in bytes.", heapUsed),
      gauge("uptime_seconds", "How long it has been running.", Math.round(process.uptime())),
      gauge(
        "event_loop_delay_seconds",
        "How late the event loop was since the last reading: the 99th percentile.",
        this.lateness(),
      ),
      {
        name: "ampm_process_cpu_seconds_total",
        type: "counter",
        help: "Processor time it used, in seconds.",
        value: (user + system) / 1e6,
      },
    ];
  }

  private lateness(): number {
    if (!this.delay) {
      this.delay = monitorEventLoopDelay({ resolution: LOOK_EVERY_MS });
      this.delay.enable();
      return 0;
    }
    const nanoseconds = this.delay.count > 0 ? this.delay.percentile(99) : 0;
    this.delay.reset();
    // Each look is itself LOOK_EVERY_MS after the last one: only what is beyond that was lateness.
    return Math.max(0, nanoseconds / 1e9 - LOOK_EVERY_MS / 1000);
  }
}
