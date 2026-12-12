import nodemailer from "nodemailer";
import { brand } from "@/lib/brand";
import { escapeHtml } from "@/lib/utils";

interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    content: string;
    contentType?: string;
  }>;
}

export async function sendCorporateEmail(params: SendEmailParams) {
  const host = process.env.SMTP_HOST || "127.0.0.1";
  const port = Number(process.env.SMTP_PORT || 54325);
  const user = process.env.SMTP_USER || undefined;
  const pass = process.env.SMTP_PASS || undefined;
  const from =
    process.env.SMTP_FROM ||
    `${brand.companyName} Carreiras <carreiras@${brand.domain}>`;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  const info = await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html:
      params.html ||
      `<div style="font-family:Inter,Arial,sans-serif;color:#0f172a;max-width:560px;line-height:1.6">
        <p style="font-size:11px;font-weight:700;letter-spacing:1.6px;color:#2f3e68;text-transform:uppercase">${escapeHtml(brand.eyebrow)}</p>
        <div style="white-space:pre-line;font-size:14px;color:#334155">${escapeHtml(params.text)}</div>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0"/>
        <p style="font-size:11px;color:#64748b">${escapeHtml(brand.legalName)} &bull; CNPJ ${escapeHtml(brand.cnpj)}</p>
      </div>`,
    ...(params.attachments?.length ? { attachments: params.attachments } : {}),
  });

  return { messageId: info.messageId };
}

export function buildInterviewIcs(params: {
  title: string;
  description: string;
  location: string;
  startIso: string;
  durationMinutes: number;
}): string {
  const start = new Date(params.startIso);
  const end = new Date(start.getTime() + params.durationMinutes * 60_000);

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const escapeIcs = (str: string) =>
    str
      .replace(/\r/g, "")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Med Mais Saude//ATS Carreiras//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@${brand.domain}`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escapeIcs(params.title)}`,
    `DESCRIPTION:${escapeIcs(params.description)}`,
    `LOCATION:${escapeIcs(params.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
