// Endereço público do painel, para redirecionar o navegador.
// Atrás de túnel ou proxy (nginx), o servidor se vê como "localhost"; por isso usamos
// APP_URL (se configurado) ou os cabeçalhos x-forwarded-* que o proxy envia.
export function urlPublica(caminho: string, req: Request) {
  if (process.env.APP_URL) return new URL(caminho, process.env.APP_URL);
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  return host ? new URL(caminho, `${proto}://${host}`) : new URL(caminho, req.url);
}
