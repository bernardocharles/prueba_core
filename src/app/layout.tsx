import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "GEO Insights — Qué entiende la IA de tu marca",
  description: "Audita señales técnicas y editoriales para motores generativos e interpreta el contenido de marca en web y redes.",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-dvh">
        <header className="material sticky top-0 z-40 border-b border-line/60">
          <nav className="mx-auto flex h-12 max-w-6xl items-center gap-6 px-5 text-[13px]">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span aria-hidden className="grid h-6 w-6 place-items-center rounded-[7px] bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] text-[11px] font-bold text-white">G</span>
              GEO Insights
            </Link>
            <Link href="/" className="text-ink2 hover:text-ink">Resumen</Link>
            <Link href="/brands" className="text-ink2 hover:text-ink">Marcas</Link>
            <a href="/api/services" className="ml-auto text-ink2 hover:text-ink">API</a>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-5 pb-24 pt-8">{children}</main>
      </body>
    </html>
  );
}
