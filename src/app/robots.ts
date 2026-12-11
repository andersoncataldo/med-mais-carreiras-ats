import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/vagas/", "/acompanhar", "/lgpd"],
        disallow: ["/admin", "/api/admin", "/api/dev", "/proposta", "/candidato"],
      },
    ],
    sitemap: `${brand.appUrl}/sitemap.xml`,
  };
}
