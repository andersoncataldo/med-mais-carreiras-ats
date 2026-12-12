import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import { EMPLOYMENT_TYPE_LABELS, WORK_MODEL_LABELS, type EmploymentType, type WorkModel } from "@/lib/types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * GET /api/public/feed.xml — Feed XML público padrão de agregadores de vagas (Indeed, Jooble, Talent.com).
 */
export async function GET() {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const { data: jobs } = await supabase
    .from("jobs")
    .select("*, department:departments(name)")
    .eq("status", "published")
    .eq("is_talent_pool", false)
    .or(`closes_at.is.null,closes_at.gt.${nowIso}`)
    .order("published_at", { ascending: false });

  const itemsXml = (jobs || [])
    .map((job) => {
      const dept = Array.isArray(job.department)
        ? job.department[0]
        : job.department;
      return `  <job>
    <id>${escapeXml(job.id)}</id>
    <title>${escapeXml(job.title)}</title>
    <date>${escapeXml(job.published_at || job.created_at)}</date>
    <referencenumber>${escapeXml(job.slug)}</referencenumber>
    <url>${escapeXml(`${brand.appUrl}/vagas/${job.slug}?src=xml_feed`)}</url>
    <company>${escapeXml(brand.legalName)}</company>
    <city>${escapeXml(job.location_city)}</city>
    <state>${escapeXml(job.location_state)}</state>
    <country>BR</country>
    <category>${escapeXml(dept?.name || "Geral")}</category>
    <jobtype>${escapeXml(EMPLOYMENT_TYPE_LABELS[job.employment_type as EmploymentType] || job.employment_type)}</jobtype>
    <remotetype>${escapeXml(WORK_MODEL_LABELS[job.work_model as WorkModel] || job.work_model)}</remotetype>
    <description>${escapeXml(`${job.summary}\n\n${job.description}\n\nRequisitos:\n${job.requirements}`)}</description>
  </job>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<source>
  <publisher>${escapeXml(brand.companyName)}</publisher>
  <publisherurl>${escapeXml(brand.appUrl)}</publisherurl>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml}
</source>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
