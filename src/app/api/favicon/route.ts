import { NextResponse } from "next/server";
import { obtenerConfiguracion, resolveFaviconUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const sistema = await obtenerConfiguracion();
  const favicon = resolveFaviconUrl(sistema.favicon);

  if (favicon && favicon.startsWith("data:image/")) {
    const match = favicon.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      const mimeType = match[1];
      const buffer = Buffer.from(match[2], "base64");
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }
  }

  return new NextResponse(null, { status: 204 });
}
