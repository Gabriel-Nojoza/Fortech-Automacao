// Cliente da API do TikTok Shop (Partner Center), parte de AFILIADO (Affiliate Creator API).
// Serve para postar vídeos com o link do produto (a âncora laranja "Loja ·") sem a pessoa abrir o app.
// SÓ PARA O SERVIDOR: usa o app_secret. Nunca importe este arquivo numa tela ("use client").
// Referência: claude\projetos\painel-tiktok\API-TIKTOKSHOP.md

import { createHmac } from "node:crypto";

const API = process.env.TIKTOKSHOP_API_BASE || "https://open-api.tiktokglobalshop.com";
const AUTH = process.env.TIKTOKSHOP_AUTH_BASE || "https://auth.tiktok-shops.com";
// Tela onde o criador autoriza o app (o endereço de volta é o cadastrado no Partner Center)
const AUTORIZAR = process.env.TIKTOKSHOP_AUTH_URL || "https://shop.tiktok.com/alliance/creator/auth";

/** Erro vindo do TikTok Shop, com o código numérico oficial. */
export class ShopErro extends Error {
  constructor(public codigo: string, mensagem: string, public status = 0) {
    super(mensagem || codigo);
  }
  get temporario() {
    return this.status >= 500 || this.status === 429 || this.codigo === "rede";
  }
}

function credenciais() {
  const app_key = process.env.TIKTOKSHOP_APP_KEY;
  const app_secret = process.env.TIKTOKSHOP_APP_SECRET;
  if (!app_key || !app_secret) {
    throw new ShopErro("sem_configuracao", "Faltam TIKTOKSHOP_APP_KEY ou TIKTOKSHOP_APP_SECRET no servidor.");
  }
  return { app_key, app_secret };
}

/**
 * Assinatura oficial do TikTok Shop:
 *   texto = segredo + caminho + (parâmetros em ordem alfabética, "chave"+"valor", sem sign e access_token)
 *           + corpo JSON (não entra quando o envio é multipart/form-data) + segredo
 *   sign  = HMAC-SHA256(texto, chave = segredo), em hexadecimal
 */
export function assinar(caminho: string, query: Record<string, string>, corpo: string, segredo: string) {
  const params = Object.keys(query)
    .filter((k) => k !== "sign" && k !== "access_token")
    .sort()
    .map((k) => `${k}${query[k]}`)
    .join("");
  return createHmac("sha256", segredo).update(`${segredo}${caminho}${params}${corpo}${segredo}`).digest("hex");
}

async function pedir(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, cache: "no-store" });
  } catch (e) {
    throw new ShopErro("rede", `Sem conexão com o TikTok Shop: ${(e as Error).message}`);
  }
}

/** Resposta padrão: { code: 0, message, data, request_id } */
async function ler<T>(r: Response): Promise<T> {
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.code !== 0) {
    throw new ShopErro(String(j.code ?? `http_${r.status}`), j.message || `HTTP ${r.status}`, r.status);
  }
  return j.data as T;
}

type Opcoes = { metodo?: "GET" | "POST"; query?: Record<string, string>; json?: unknown; form?: FormData };

/** Chama a API assinada com o token do criador. */
async function api<T>(caminho: string, token: string, o: Opcoes = {}): Promise<T> {
  const { app_key, app_secret } = credenciais();
  const query: Record<string, string> = { ...(o.query ?? {}), app_key, timestamp: String(Math.floor(Date.now() / 1000)) };
  const corpo = o.json === undefined ? "" : JSON.stringify(o.json);
  query.sign = assinar(caminho, query, o.form ? "" : corpo, app_secret);

  const headers: Record<string, string> = { "x-tts-access-token": token };
  // no multipart o fetch monta o Content-Type com o "boundary" sozinho
  if (!o.form) headers["Content-Type"] = "application/json";

  const r = await pedir(`${API}${caminho}?${new URLSearchParams(query)}`, {
    method: o.metodo ?? (o.json !== undefined || o.form ? "POST" : "GET"),
    headers,
    body: o.form ?? (o.json === undefined ? undefined : corpo),
  });
  return ler<T>(r);
}

// ---------------- Autorização do criador e tokens ----------------

export function urlAutorizacao(state: string) {
  const { app_key } = credenciais();
  return `${AUTORIZAR}?${new URLSearchParams({ app_key, state })}`;
}

export type TokensShop = {
  access_token: string;
  access_token_expire_in: number;
  refresh_token: string;
  refresh_token_expire_in: number;
  open_id?: string;
  seller_name?: string;
  seller_base_region?: string;
  user_type?: number;
  granted_scopes?: string[];
};

async function token(caminho: string, params: Record<string, string>): Promise<TokensShop> {
  const { app_key, app_secret } = credenciais();
  const r = await pedir(`${AUTH}${caminho}?${new URLSearchParams({ app_key, app_secret, ...params })}`, { method: "GET" });
  const t = await ler<TokensShop>(r);
  if (!t?.access_token) throw new ShopErro("sem_token", "O TikTok Shop não devolveu o token.");
  return t;
}

export function trocarCodigo(auth_code: string) {
  return token("/api/v2/token/get", { auth_code, grant_type: "authorized_code" });
}

/** Renova o acesso. O TikTok Shop pode devolver um refresh_token novo: sempre salve o que voltar. */
export function renovarToken(refresh_token: string) {
  return token("/api/v2/token/refresh", { refresh_token, grant_type: "refresh_token" });
}

/**
 * Os campos "expire_in" do TikTok Shop costumam vir como data/hora final (segundos desde 1970);
 * se vier um número pequeno, tratamos como "segundos a partir de agora".
 */
export function quandoVence(valor: number | undefined, padraoDias: number) {
  if (!valor || valor <= 0) return new Date(Date.now() + padraoDias * 86400_000);
  return valor > 1_000_000_000 ? new Date(valor * 1000) : new Date(Date.now() + valor * 1000);
}

// ---------------- Vitrine (produtos do afiliado) ----------------

export type ProdutoVitrine = {
  id: string;
  titulo: string;
  imagem: string | null;
  preco: string | null;
  comissao: string | null; // ex.: "12%"
  loja: string | null;
  link: string | null;
  disponivel: boolean;
};

type ProdutoApi = {
  id: string;
  title: string;
  main_images?: { url: string }[];
  price?: {
    original_price?: { currency?: string; minimum_amount?: string; maximum_amount?: string };
    seller_discount_price?: { currency?: string; minimum_amount?: string };
    platform_discount_price?: { currency?: string; minimum_amount?: string };
  };
  commission?: { rate?: number };
  shop?: { name?: string };
  detail_link?: string;
  status?: { added_status?: string; inventory_status?: string; is_hidden?: boolean; review_status?: string };
};

function dinheiro(valor?: string, moeda?: string) {
  if (!valor) return null;
  const n = Number(valor);
  if (!Number.isFinite(n)) return valor;
  return n.toLocaleString("pt-BR", { style: "currency", currency: moeda || "BRL" });
}

function simplificar(p: ProdutoApi): ProdutoVitrine {
  const pr = p.price;
  const menor = pr?.platform_discount_price?.minimum_amount
    ? pr.platform_discount_price
    : pr?.seller_discount_price?.minimum_amount
      ? pr.seller_discount_price
      : pr?.original_price;
  return {
    id: p.id,
    titulo: p.title,
    imagem: p.main_images?.[0]?.url ?? null,
    preco: dinheiro(menor?.minimum_amount, menor?.currency),
    comissao: p.commission?.rate ? `${(p.commission.rate / 100).toLocaleString("pt-BR")}%` : null,
    loja: p.shop?.name ?? null,
    link: p.detail_link ?? null,
    disponivel:
      p.status?.inventory_status !== "SOLD_OUT" &&
      p.status?.review_status !== "UNAVAILABLE" &&
      p.status?.added_status !== "REJECTED",
  };
}

/** Lista os produtos da vitrine do criador (20 por página). */
export async function listarVitrine(token: string, pagina?: string) {
  const query: Record<string, string> = { page_size: "20", origin: "SHOWCASE" };
  if (pagina) query.page_token = pagina;
  const d = await api<{ products?: ProdutoApi[]; next_page_token?: string; total_count?: number }>(
    "/affiliate_creator/202405/showcases/products",
    token,
    { query }
  );
  return { produtos: (d.products ?? []).map(simplificar), proxima: d.next_page_token || null, total: d.total_count ?? null };
}

/** Coloca um produto na vitrine a partir do link copiado no TikTok Shop. */
export async function adicionarNaVitrine(token: string, link: string) {
  const d = await api<{ errors?: { code: number; message: string }[] }>("/affiliate_creator/202405/showcases/products/add", token, {
    json: { add_type: "PRODUCT_LINK", product_link: link },
  });
  const erro = d?.errors?.[0];
  if (erro) throw new ShopErro(String(erro.code), erro.message);
}

// ---------------- Postagem com o link do produto ----------------

/** 1) Sobe o arquivo de vídeo (até 100 MB). Devolve o id do arquivo. */
export async function enviarVideo(token: string, bytes: Uint8Array<ArrayBuffer>, tipo: string, nome: string) {
  const form = new FormData();
  form.append("data", new Blob([bytes], { type: tipo }), nome);
  const d = await api<{ video_file: { id: string } }>("/affiliate_creator/202505/videos/video_files", token, { form });
  return d.video_file.id;
}

export type Produto = { product_id: string; title: string };

/** 2) Pede a pré-análise do vídeo + produto (regras e qualidade). Devolve o id da tarefa. */
export async function pedirPrecheck(token: string, arquivoId: string, produto: Produto) {
  const d = await api<{ precheck: { task_id: string } }>("/affiliate_creator/202511/videos/precheck_task", token, {
    json: { product_link_info: produto, video_info: { file_id: arquivoId } },
  });
  return d.precheck.task_id;
}

type Checagem = { status: "SUCCESS" | "FAIL" | "PROCESSING"; issues?: { code?: string; risk?: string; suggestions?: string }[] };
export type ResultadoPrecheck = { good_quality_check_result?: Checagem; violation_check_result?: Checagem };

export async function consultarPrecheck(token: string, taskId: string) {
  const d = await api<{ precheck_task: ResultadoPrecheck }>(
    `/affiliate_creator/202601/videos/precheck_tasks/${encodeURIComponent(taskId)}`,
    token
  );
  return d.precheck_task;
}

/** 3) Publica o vídeo com a âncora do produto. Devolve o id do vídeo. */
export async function publicarVideo(token: string, arquivoId: string, produto: Produto, legenda: string) {
  const d = await api<{ video: { id: string } }>("/affiliate_creator/202505/videos", token, {
    json: { product_link_info: produto, video_info: { file_id: arquivoId, title: legenda } },
  });
  return d.video.id;
}

/** 4) Situação da publicação: SUCCESS, FAIL ou PROCESSING. */
export async function consultarVideo(token: string, videoId: string) {
  const d = await api<{ video: { id: string; post_status: "SUCCESS" | "FAIL" | "PROCESSING"; post_time?: number } }>(
    `/affiliate_creator/202509/videos/${encodeURIComponent(videoId)}/status`,
    token
  );
  return d.video;
}

// ---------------- Mensagens em português ----------------

export function mensagemErroShop(e: unknown) {
  if (e instanceof ShopErro) {
    if (e.codigo === "sem_configuracao") return "O servidor ainda não tem as chaves do app do TikTok Shop configuradas.";
    if (e.codigo === "sem_conta") return "Nenhuma conta do TikTok Shop conectada. Conecte em Conta TikTok.";
    if (e.codigo === "conexao_vencida") return "A conexão com o TikTok Shop venceu. Conecte de novo em Conta TikTok.";
    if (e.codigo === "rede") return e.message;
    return `Erro do TikTok Shop (${e.codigo}): ${e.message}`.slice(0, 300);
  }
  return `Erro inesperado: ${(e as Error)?.message ?? e}`.slice(0, 300);
}

/** Junta os problemas apontados pela pré-análise num texto curto. */
export function problemasPrecheck(c?: Checagem) {
  const itens = (c?.issues ?? []).map((i) => [i.risk || i.code, i.suggestions].filter(Boolean).join(": "));
  return itens.join(" | ").slice(0, 280) || "motivo não informado";
}
