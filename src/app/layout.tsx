import type { Metadata } from "next";
import { obtenerConfiguracion, resolveFaviconUrl } from "@/lib/config";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const [sistema, faviconUrl] = await Promise.all([
    obtenerConfiguracion(),
    Promise.resolve(resolveFaviconUrl()),
  ]);

  return {
    title: sistema.nombre_sistema || "Sistema Taller",
    description: "Sistema de Taller y Reparaciones",
    ...(faviconUrl
      ? {
          icons: {
            icon: faviconUrl,
            shortcut: faviconUrl,
            apple: faviconUrl,
          },
        }
      : {}),
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-[#f8fafc] text-[#1e293b]">
        {children}
      </body>
    </html>
  );
}
