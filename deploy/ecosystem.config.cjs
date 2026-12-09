// pm2: mantém o painel no ar na VPS e religa sozinho se cair.
//   npm ci && npm run build && pm2 start deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: "painel-tiktok",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3050",
      cwd: __dirname + "/..",
      env: { NODE_ENV: "production" },
      max_memory_restart: "600M",
    },
  ],
};
