import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: `Agenda TikTok — ${process.env.NEXT_PUBLIC_NOME_LOJA ?? "Painel"}`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
