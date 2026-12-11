import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const src = (searchParams.get("src") || "cartaz").replace(/[^a-z0-9_-]/gi, "");

  const supabase = await createClient();
  const { data: job } = await supabase
    .from("jobs")
    .select("slug, title")
    .eq("id", id)
    .maybeSingle();

  if (!job) {
    return NextResponse.json({ error: "Vaga não encontrada." }, { status: 404 });
  }

  const targetUrl = `${brand.appUrl}/vagas/${job.slug}?src=${encodeURIComponent(src)}`;
  const svg = await QRCode.toString(targetUrl, {
    type: "svg",
    margin: 2,
    width: 240,
    color: {
      dark: "#0c1427",
      light: "#ffffff",
    },
  });

  return NextResponse.json({ url: targetUrl, svg, title: job.title });
}
