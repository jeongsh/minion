import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createCopy } from "@/components/use-copy";

export async function getServerCopy() {
  return createCopy(await getTranslations());
}

export async function localizedMetadata(metadata: Metadata): Promise<Metadata> {
  const t = await getServerCopy();
  const title = typeof metadata.title === "string" ? t(metadata.title) : metadata.title;
  const description = metadata.description ? t(metadata.description) : metadata.description;
  return {
    ...metadata,
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    ...(metadata.openGraph && typeof title === "string" && {
      openGraph: { ...metadata.openGraph, title, description: description ?? undefined },
    }),
    ...(metadata.twitter && typeof title === "string" && {
      twitter: { ...metadata.twitter, title, description: description ?? undefined },
    }),
  };
}
