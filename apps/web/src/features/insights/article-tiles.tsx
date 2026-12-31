import Link from "next/link";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { Photo } from "@/components/site";

import type { Article } from "./articles";
import { articleHref } from "./insights-content";

type Tile = Pick<Article, "slug" | "topic" | "title" | "photo">;

/** An article as a photograph with its topic and title. */
export function ArticleTile({ slug, topic, title, photo }: Tile) {
  return (
    <Link
      href={articleHref(slug)}
      className={cn("group flex flex-col gap-3.5 rounded", focusRingStyles)}
    >
      <Photo
        name={photo}
        sizes="(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw"
        className="h-64 w-full rounded"
      />
      <span className={textStyles({ variant: "caption", tone: "accent", weight: "semibold" })}>
        {topic}
      </span>
      <span
        className={cn(
          textStyles({ variant: "title" }),
          "text-3xl decoration-1 underline-offset-8 group-hover:underline",
        )}
      >
        {title}
      </span>
    </Link>
  );
}

/** An article as one line, under those with photographs. */
export function ArticleRow({ slug, topic, title }: Omit<Tile, "photo">) {
  return (
    <Link
      href={articleHref(slug)}
      className={cn(
        "group flex flex-col gap-1 rounded-sm py-5 md:flex-row md:items-baseline md:gap-8",
        focusRingStyles,
      )}
    >
      <span
        className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "md:w-52 md:shrink-0")}
      >
        {topic}
      </span>
      <span
        className={cn(
          textStyles({ variant: "title" }),
          "text-3xl decoration-1 underline-offset-8 group-hover:underline xl:text-4xl",
        )}
      >
        {title}
      </span>
    </Link>
  );
}
