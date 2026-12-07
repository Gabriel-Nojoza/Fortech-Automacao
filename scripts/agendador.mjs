// Agendador local: chama o robô de publicação (/api/cron/publicar) a cada minuto.
// Uso (com o painel rodando):  npm run agendador
// Em produção na VPS, prefira o crontab (veja o README).
import { readFileSync } from "node:fs";

// lê o .env.local sem precisar de biblioteca
const env = {};
try {
  for (const linha of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* sem .env.local: usa só as variáveis do sistema */
}

const segredo = process.env.CRON_SECRET || env.CRON_SECRET;
const url = process.env.AGENDADOR_URL || "http://localhost:3010/api/cron/publicar";
const intervalo = 60_000;

if (!segredo) {
  console.error("Falta CRON_SECRET no .env.local");
  process.exit(1);
}

async function rodada() {
  const hora = new Date().toLocaleTimeString("pt-BR");
  try {
    const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${segredo}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) console.log(`[${hora}] erro ${r.status}: ${j.error ?? "resposta inválida"}`);
    else if (j.log?.length) console.log(`[${hora}] ` + j.log.join("\n           "));
    else console.log(`[${hora}] nada para publicar`);
  } catch (e) {
    console.log(`[${hora}] painel fora do ar? (${e.message})`);
  }
}

console.log(`Agendador ligado: ${url} a cada ${intervalo / 1000}s. Ctrl+C para parar.`);
await rodada();
setInterval(rodada, intervalo);
