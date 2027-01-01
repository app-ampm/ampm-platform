"use client";

import { useState, type ReactNode } from "react";

import { Band } from "@/components/site/band";
import { SectionHeading } from "@/components/site/section-heading";
import { TopicPills } from "@/components/site/topic-pills";

import type { Topic } from "./articles";
import { INSIGHTS_COPY as COPY } from "./insights-content";

/** One article the server drew both ways, with the topic the pills sort it by. */
export interface ArticleItem {
  readonly key: string;
  readonly topic: Topic;
  readonly tile: ReactNode;
  readonly row: ReactNode;
}

export interface ArticlesBrowserProps {
  /** Newest first. */
  readonly items: readonly ArticleItem[];
  /** The topics somebody has written about, in the pills' order. */
  readonly topics: readonly Topic[];
}

/** How many stand as photographs; the rest are lines under them. */
const TILES = 4;

/** Every article with the topic pills beside the heading. Only the chosen topic lives on the client. */
export function ArticlesBrowser({ items, topics }: ArticlesBrowserProps) {
  const [topic, setTopic] = useState("all");
  const shown = topic === "all" ? items : items.filter((item) => item.topic === topic);
  const options = [
    { value: "all", label: COPY.all },
    ...topics.map((value) => ({ value, label: value })),
  ];
  return (
    <Band labelledBy="latest-heading" className="gap-8 md:gap-11 xl:py-24">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <SectionHeading id="latest-heading">{COPY.latest}</SectionHeading>
        {topics.length > 1 ? (
          <TopicPills label={COPY.topics} options={options} value={topic} onChange={setTopic} />
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {COPY.shown(shown.length, topic)}
      </p>
      <ul className="grid gap-x-5 gap-y-9 md:grid-cols-2 xl:grid-cols-4">
        {shown.slice(0, TILES).map(({ key, tile }) => (
          <li key={key}>{tile}</li>
        ))}
      </ul>
      {shown.length > TILES ? (
        <ul className="border-b border-subtle md:mt-7">
          {shown.slice(TILES).map(({ key, row }) => (
            <li key={key} className="border-t border-subtle">
              {row}
            </li>
          ))}
        </ul>
      ) : null}
    </Band>
  );
}
