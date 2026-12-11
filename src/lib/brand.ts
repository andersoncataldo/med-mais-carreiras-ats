export const brand = {
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || "Med Mais Saúde",
  legalName: process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME || "Med Mais Saúde Ltda",
  eyebrow: process.env.NEXT_PUBLIC_COMPANY_EYEBROW || "DISTRIBUIDORA MAIS SAÚDE",
  groupName: process.env.NEXT_PUBLIC_COMPANY_GROUP || "Grupo Mais",
  cnpj: process.env.NEXT_PUBLIC_COMPANY_CNPJ || "29.011.429/0001-66",
  domain: process.env.NEXT_PUBLIC_COMPANY_DOMAIN || "dmmsaude.com.br",
  privacyEmail: process.env.NEXT_PUBLIC_COMPANY_PRIVACY_EMAIL || "lgpd@dmmsaude.com.br",
  logoPath: process.env.NEXT_PUBLIC_COMPANY_LOGO_PATH || "/logo-med-mais.svg",
  primaryCity: process.env.NEXT_PUBLIC_COMPANY_PRIMARY_CITY || "Goiânia - GO",
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  enableDevLogin: process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === "true",
  requireCandidateLogin: process.env.NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN === "true",
} as const;
