// Cliente da API oficial do TikTok (Login Kit + Content Posting API).
// SÓ PARA O SERVIDOR: usa o client_secret. Nunca importe este arquivo numa tela ("use client").
// Referência: claude\projetos\painel-tiktok\API-TIKTOK.md

const API = process.env.TIKTOK_API_BASE || "https://open.tiktokapis.com";
const AUTORIZAR = process.env.TIKTOK_AUTH_URL || "https://www.tiktok.com/v2/auth/authorize/";
export const ESCOPOS = "user.info.basic,video.publish";

export const PRIVACIDADES = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"] as const;
export type Privacidade = (typeof PRIVACIDADES)[number];

/** Erro vindo do TikTok, com o código oficial (ex.: spam_risk_too_many_posts). */
export class TikTokErro extends Error {
  constructor(public codigo: string, mensagem: string, public status = 0) {
    super(mensagem || codigo);
  }
  /** vale a pena tentar de novo mais tarde? */
  get temporario() {
    return this.status >= 500 || this.codigo === "rate_limit_exceeded" || this.codigo === "internal" || this.codigo === "rede";
  }
}

function credenciais() {
  const client_key = process.env.TIKTOK_CLIENT_KEY;
  const client_secret = process.env.TIKTOK_CLIENT_SECRET;
  const redirect_uri = process.env.TIKTOK_REDIRECT_URI;
  if (!client_key || !client_secret || !redirect_uri) {
    throw new TikTokErro("sem_configuracao", "Faltam TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET ou TIKTOK_REDIRECT_URI no servidor.");
  }
  return { client_key, client_secret, redirect_uri };
}

async function pedir(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, cache: "no-store" });
  } catch (e) {
    throw new TikTokErro("rede", `Sem conexão com o TikTok: ${(e as Error).message}`);
  }
}

/** Chamadas JSON da API v2: resposta { data, error: { code, message } } */
async function api<T>(caminho: string, token: string, corpo?: unknown, metodo = "POST"): Promise<T> {
  const r = await pedir(`${API}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  const codigo: string = j?.error?.code ?? (r.ok ? "ok" : `http_${r.status}`);
  if (codigo !== "ok") throw new TikTokErro(codigo, j?.error?.message ?? "", r.status);
  return j.data as T;
}

// ---------------- Login e tokens ----------------

export function urlAutorizacao(state: string) {
  const { client_key, redirect_uri } = credenciais();
  const p = new URLSearchParams({ client_key, response_type: "code", scope: ESCOPOS, redirect_uri, state });
  return `${AUTORIZAR}?${p.toString()}`;
}

export type Tokens = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  open_id: string;
  scope: string;
};

async function token(corpo: Record<string, string>): Promise<Tokens> {
  const r = await pedir(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(corpo).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error || !j.access_token) {
    throw new TikTokErro(j.error || `http_${r.status}`, j.error_description || "Falha ao obter o token do TikTok.", r.status);
  }
  return j as Tokens;
}

export function trocarCodigo(code: string) {
  const { client_key, client_secret, redirect_uri } = credenciais();
  return token({ client_key, client_secret, code, grant_type: "authorization_code", redirect_uri });
}

/** Renova o acesso. ATENÇÃO: o TikTok devolve um refresh_token NOVO e o antigo para de valer. */
export function renovarToken(refresh_token: string) {
  const { client_key, client_secret } = credenciais();
  return token({ client_key, client_secret, grant_type: "refresh_token", refresh_token });
}

export async function revogarToken(tokenAcesso: string) {
  const { client_key, client_secret } = credenciais();
  await pedir(`${API}/v2/oauth/revoke/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key, client_secret, token: tokenAcesso }).toString(),
  });
}

export async function buscarUsuario(tokenAcesso: string) {
  const d = await api<{ user: { open_id: string; display_name?: string; avatar_url?: string } }>(
    "/v2/user/info/?fields=open_id,avatar_url,display_name",
    tokenAcesso,
    undefined,
    "GET"
  );
  return d.user;
}

// ---------------- Postagem ----------------

export type Criador = {
  creator_nickname: string;
  creator_username: string;
  creator_avatar_url: string;
  privacy_level_options: Privacidade[];
  comment_disabled: boolean;
  duet_disabled: boolean;
  stitch_disabled: boolean;
  max_video_post_duration_sec: number;
};

/** Dados atuais da conta (obrigatório consultar ao abrir a tela de postagem e antes de postar). */
export function consultarCriador(tokenAcesso: string) {
  return api<Criador>("/v2/post/publish/creator_info/query/", tokenAcesso, {});
}

export type InfoPost = {
  title: string; // no TikTok, "title" é a legenda do vídeo (até 2200)
  privacy_level: Privacidade;
  disable_comment: boolean;
  disable_duet: boolean;
  disable_stitch: boolean;
  brand_organic_toggle: boolean; // "Sua marca"
  brand_content_toggle: boolean; // "Conteúdo de marca" (parceria paga)
};

const MB = 1024 * 1024;

/** Como dividir o vídeo: até 64 MB vai inteiro; acima disso, pedaços de 10 MB (a sobra vai no último). */
export function planoDePedacos(tamanho: number) {
  if (tamanho <= 64 * MB) return { chunk_size: tamanho, total_chunk_count: 1 };
  const chunk_size = 10 * MB;
  return { chunk_size, total_chunk_count: Math.floor(tamanho / chunk_size) };
}

export async function iniciarPostagem(tokenAcesso: string, post: InfoPost, tamanho: number) {
  const plano = planoDePedacos(tamanho);
  return api<{ publish_id: string; upload_url: string }>("/v2/post/publish/video/init/", tokenAcesso, {
    post_info: post,
    source_info: { source: "FILE_UPLOAD", video_size: tamanho, ...plano },
  });
}

/** Sobe o arquivo para o upload_url, pedaço por pedaço, na ordem. */
export async function enviarArquivo(uploadUrl: string, bytes: Uint8Array, tipo: string) {
  const total = bytes.length;
  const { chunk_size, total_chunk_count } = planoDePedacos(total);
  for (let i = 0; i < total_chunk_count; i++) {
    const inicio = i * chunk_size;
    const fim = i === total_chunk_count - 1 ? total - 1 : inicio + chunk_size - 1;
    const pedaco = bytes.slice(inicio, fim + 1).buffer; // cópia só deste pedaço
    const r = await pedir(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": tipo,
        "Content-Length": String(pedaco.byteLength),
        "Content-Range": `bytes ${inicio}-${fim}/${total}`,
      },
      body: pedaco,
    });
    if (r.status !== 201 && r.status !== 206) {
      throw new TikTokErro(`upload_${r.status}`, `O TikTok recusou o envio do vídeo (HTTP ${r.status}).`, r.status);
    }
  }
}

export type StatusPost = {
  status: "PROCESSING_UPLOAD" | "PROCESSING_DOWNLOAD" | "SEND_TO_USER_INBOX" | "PUBLISH_COMPLETE" | "FAILED";
  fail_reason?: string;
  publicaly_available_post_id?: (number | string)[];
};

export function consultarStatus(tokenAcesso: string, publish_id: string) {
  return api<StatusPost>("/v2/post/publish/status/fetch/", tokenAcesso, { publish_id });
}

// ---------------- Mensagens em português ----------------

const MENSAGENS: Record<string, string> = {
  spam_risk_too_many_posts: "Sua conta chegou no limite de postagens do dia do TikTok. Agende para amanhã.",
  spam_risk_user_banned_from_posting: "O TikTok bloqueou novas postagens nesta conta. Verifique a conta no app do TikTok.",
  spam_risk_text: "O TikTok recusou o texto da legenda como suspeito de spam. Mude a legenda e tente de novo.",
  spam_risk: "O TikTok recusou a postagem por risco de spam. Tente mais tarde com outro conteúdo.",
  reached_active_user_cap: "O limite diário de contas do aplicativo foi atingido. A Fortech já foi avisada; tente mais tarde.",
  unaudited_client_can_only_post_to_private_accounts:
    "O aplicativo ainda está em aprovação no TikTok: por enquanto só posta em conta privada e o vídeo sai como 'Só eu'.",
  privacy_level_option_mismatch: "A opção de privacidade escolhida não está mais disponível nesta conta. Escolha de novo.",
  access_token_invalid: "A conexão com o TikTok expirou. Conecte sua conta de novo em Conta TikTok.",
  scope_not_authorized: "A conta foi conectada sem permissão para postar. Conecte de novo e aceite todas as permissões.",
  auth_removed: "Você removeu o acesso do painel no TikTok. Conecte sua conta de novo.",
  rate_limit_exceeded: "Muitos pedidos ao TikTok em pouco tempo. Vamos tentar de novo em instantes.",
  file_format_check_failed: "O TikTok não aceitou o formato do vídeo. Use MP4 (H.264).",
  duration_check_failed: "A duração do vídeo não é aceita por esta conta.",
  frame_rate_check_failed: "O TikTok não aceitou a taxa de quadros do vídeo (use entre 23 e 60 fps).",
  picture_size_check_failed: "O TikTok não aceitou a resolução do vídeo (cada lado entre 360 e 4096 px).",
  internal: "Erro interno do TikTok. Vamos tentar de novo.",
  sem_conta: "Nenhuma conta TikTok conectada. Conecte em Conta TikTok.",
  sem_configuracao: "O servidor ainda não tem as chaves do app do TikTok configuradas.",
};

export function mensagemErro(e: unknown) {
  if (e instanceof TikTokErro) return MENSAGENS[e.codigo] ?? `Erro do TikTok (${e.codigo}): ${e.message}`.slice(0, 300);
  return `Erro inesperado: ${(e as Error)?.message ?? e}`.slice(0, 300);
}
export const mensagemFalha = (motivo?: string) => (motivo && MENSAGENS[motivo]) || `O TikTok não publicou o vídeo (${motivo || "motivo não informado"}).`;
