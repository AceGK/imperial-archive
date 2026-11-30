"use server";

import { groq } from "next-sanity";
import { client } from "@/lib/sanity/sanity.client";

export type BookTitle = { _id: string; title: string; slug: string | null };

/** Titles and links for the stats page's most-tracked books (public catalog data) */
export async function getBookTitles(ids: string[]): Promise<BookTitle[]> {
  const safeIds = ids
    .filter((id) => typeof id === "string" && id.length <= 200 && !id.startsWith("drafts."))
    .slice(0, 100);
  if (safeIds.length === 0) return [];
  return client.fetch<BookTitle[]>(
    groq`*[_id in $ids && !(_id match "drafts.*")]{ _id, title, "slug": slug.current }`,
    { ids: safeIds },
  );
}
