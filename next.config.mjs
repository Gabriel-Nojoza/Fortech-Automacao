/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      // Só no desenvolvimento: o túnel do VS Code (devtunnels) troca o cabeçalho "origin" para
      // localhost:3010, e o Next recusava os botões Sair/Excluir/Tentar de novo achando que era ataque (CSRF).
      // Em produção (VPS) esta lista fica vazia e a proteção do Next continua completa.
      allowedOrigins: process.env.NODE_ENV === "production" ? [] : ["localhost:3010"],
    },
  },
};

export default nextConfig;
