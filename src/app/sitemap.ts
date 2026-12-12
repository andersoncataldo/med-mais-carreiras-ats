import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = brand.appUrl;
  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/acompanhar`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/lgpd`, changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const { data: jobs } = await supabase
      .from("jobs")
      .select("slug, updated_at")
      .eq("status", "published")
      .or(`closes_at.is.null,closes_at.gt.${nowIso}`);

    const jobEntries: MetadataRoute.Sitemap = (jobs || []).map((job) => ({
      url: `${base}/vagas/${job.slug}`,
      lastModified: job.updated_at ? new Date(job.updated_at) : new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    }));

    return [...staticEntries, ...jobEntries];
  } catch {
    return staticEntries;
  }
}
